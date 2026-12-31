import { Types } from 'mongoose';
import { Memory } from '../models/Memory.js';
import { VoiceNote } from '../models/VoiceNote.js';
import { FamilyQuestion } from '../models/FamilyQuestion.js';
import { LovedOne } from '../models/LovedOne.js';
import { Capsule } from '../models/Capsule.js';
import { Timeline } from '../models/Timeline.js';
import { Album } from '../models/Album.js';
import { ArchiveChunk, type ArchiveSourceType } from '../models/ArchiveChunk.js';
import { aiEmbeddingModel, aiProvider, embedTexts } from './ai.js';

export type ArchiveSource = {
  sourceType: ArchiveSourceType;
  sourceId: string;
  title: string;
  text: string;
  href: string;
  createdAt?: Date | string | null;
  photo?: string;
};

export type ArchiveSearchResult = ArchiveSource & { score: number };

const SOURCE_LABEL: Record<ArchiveSourceType, string> = {
  memory: 'Memory',
  voice: 'Voice note',
  question: 'Question',
  lovedOne: 'Loved one',
  capsule: 'Capsule',
  timeline: 'Timeline',
  album: 'Album',
};

export function sourceLabel(type: ArchiveSourceType) {
  return SOURCE_LABEL[type] ?? type;
}

function hrefFor(type: ArchiveSourceType) {
  switch (type) {
    case 'memory':
      return '/dashboard/memories';
    case 'voice':
      return '/dashboard/voice';
    case 'question':
      return '/dashboard/questions';
    case 'lovedOne':
      return '/dashboard/loved-ones';
    case 'capsule':
      return '/dashboard/capsules';
    case 'timeline':
      return '/dashboard/timeline';
    case 'album':
      return '/dashboard/photos';
    default:
      return '/dashboard/our-family';
  }
}

export async function upsertArchiveSource(familyId: string, source: ArchiveSource): Promise<boolean> {
  if (!Types.ObjectId.isValid(familyId) || !Types.ObjectId.isValid(source.sourceId)) return false;
  const text = `${source.title}\n${source.text}`.trim().slice(0, 6000);
  if (!text) return false;
  if (!aiProvider()) return false;
  try {
    const [embedding] = await embedTexts([text]);
    if (!embedding?.length) return false;
    await ArchiveChunk.updateOne(
      { family: familyId, sourceType: source.sourceType, sourceId: source.sourceId },
      {
        $set: {
          title: source.title.slice(0, 240),
          text: text.slice(0, 8000),
          embedding,
          embeddingModel: aiEmbeddingModel(),
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true },
    );
    return true;
  } catch (error: any) {
    console.warn('Archive indexing skipped:', error?.message ?? error);
    return false;
  }
}

/** Fire-and-forget indexing used by write routes so requests stay fast. */
export function queueIndex(familyId: string, source: Omit<ArchiveSource, 'href'> & { href?: string }) {
  void upsertArchiveSource(familyId, { ...source, href: source.href ?? hrefFor(source.sourceType) }).catch(() => undefined);
}

export async function removeArchiveSource(familyId: string, sourceType: ArchiveSourceType, sourceId: string) {
  await ArchiveChunk.deleteOne({ family: familyId, sourceType, sourceId }).catch(() => undefined);
}

/* ------------------------------- reindexing ------------------------------- */

export async function collectSources(familyId: string, limit = 600): Promise<ArchiveSource[]> {
  const family = new Types.ObjectId(familyId);
  const [memories, voices, questions, lovedOnes, capsules, timelines, albums] = await Promise.all([
    Memory.find({ family }).sort({ createdAt: -1 }).limit(limit).lean(),
    VoiceNote.find({ family }).sort({ createdAt: -1 }).limit(limit).lean(),
    FamilyQuestion.find({ family, answer: { $ne: '' } }).sort({ answeredAt: -1 }).limit(limit).lean(),
    LovedOne.find({ family }).sort({ createdAt: -1 }).limit(limit).lean(),
    Capsule.find({ family, openAt: { $lte: new Date() } }).sort({ createdAt: -1 }).limit(limit).lean(),
    Timeline.find({ family }).sort({ createdAt: -1 }).limit(limit).lean(),
    Album.find({ family }).sort({ createdAt: -1 }).limit(limit).lean(),
  ]);

  const sources: ArchiveSource[] = [];
  for (const memory of memories as any[]) {
    sources.push({
      sourceType: 'memory',
      sourceId: String(memory._id),
      title: memory.title,
      text: `By ${memory.authorName || 'a family member'}. ${memory.body}`,
      href: hrefFor('memory'),
      createdAt: memory.createdAt,
      photo: memory.photos?.[0] ?? '',
    });
  }
  for (const voice of voices as any[]) {
    const text = [
      voice.transcript,
      ...(voice.versions ?? []).map((version: any) => version.text),
    ]
      .filter(Boolean)
      .join('\n');
    if (!text.trim()) continue;
    sources.push({
      sourceType: 'voice',
      sourceId: String(voice._id),
      title: voice.title || 'Voice note',
      text: `Spoken by ${voice.ownerName || 'a family member'}. ${text}`,
      href: hrefFor('voice'),
      createdAt: voice.createdAt,
    });
  }
  for (const question of questions as any[]) {
    sources.push({
      sourceType: 'question',
      sourceId: String(question._id),
      title: question.prompt,
      text: `Q: ${question.prompt}\nA: ${question.answer}${
        question.answeredByName ? `\nAnswered by ${question.answeredByName}` : ''
      }`,
      href: hrefFor('question'),
      createdAt: question.answeredAt ?? question.createdAt,
    });
  }
  for (const person of lovedOnes as any[]) {
    const text = [
      person.relationship,
      person.whoTheyAre,
      person.earlyYears,
      person.importantMoments,
      person.specialMemories,
    ]
      .filter(Boolean)
      .join('\n');
    sources.push({
      sourceType: 'lovedOne',
      sourceId: String(person._id),
      title: person.name,
      text: `Loved one: ${person.name}${person.relationship ? ` (${person.relationship})` : ''}.\n${text}`,
      href: hrefFor('lovedOne'),
      createdAt: person.createdAt,
      photo: person.photo || '',
    });
  }
  for (const capsule of capsules as any[]) {
    sources.push({
      sourceType: 'capsule',
      sourceId: String(capsule._id),
      title: capsule.title,
      text: capsule.letter || capsule.title,
      href: hrefFor('capsule'),
      createdAt: capsule.createdAt,
    });
  }
  for (const timeline of timelines as any[]) {
    const text = (timeline.events ?? [])
      .map((event: any) => `${event.date ? `[${event.date}] ` : ''}${event.title}${event.place ? ` — ${event.place}` : ''}. ${event.description ?? ''}`)
      .join('\n');
    sources.push({
      sourceType: 'timeline',
      sourceId: String(timeline._id),
      title: timeline.title,
      text,
      href: hrefFor('timeline'),
      createdAt: timeline.createdAt,
    });
  }
  for (const album of albums as any[]) {
    const text = (album.photos ?? [])
      .map((photo: any) => [photo.caption, photo.date].filter(Boolean).join(' · '))
      .filter(Boolean)
      .join('\n');
    sources.push({
      sourceType: 'album',
      sourceId: String(album._id),
      title: album.title,
      text: `${album.description ?? ''}\n${text}`.trim(),
      href: hrefFor('album'),
      createdAt: album.createdAt,
      photo: album.cover || album.photos?.[0]?.url || '',
    });
  }
  return sources;
}

export async function reindexFamily(familyId: string, replace = true) {
  if (!aiProvider()) {
    return { ok: false, indexed: 0, total: 0, message: 'Add OPENAI_API_KEY or GEMINI_API_KEY to enable semantic search.' };
  }
  const sources = await collectSources(familyId);
  let indexed = 0;
  const model = aiEmbeddingModel();
  const family = new Types.ObjectId(familyId);

  for (let offset = 0; offset < sources.length; offset += 32) {
    const batch = sources.slice(offset, offset + 32);
    const texts = batch.map((source) => `${source.title}\n${source.text}`.slice(0, 6000));
    try {
      const embeddings = await embedTexts(texts);
      const operations = batch.map((source, index) => ({
        updateOne: {
          filter: { family, sourceType: source.sourceType, sourceId: new Types.ObjectId(source.sourceId) },
          update: {
            $set: {
              title: source.title.slice(0, 240),
              text: `${source.title}\n${source.text}`.trim().slice(0, 8000),
              embedding: embeddings[index] ?? [],
              embeddingModel: model,
              updatedAt: new Date(),
            },
            $setOnInsert: { createdAt: new Date() },
          },
          upsert: true,
        },
      }));
      if (operations.length) {
        await ArchiveChunk.bulkWrite(operations as any, { ordered: false });
        indexed += operations.filter((operation) => (operation.updateOne.update.$set.embedding as number[]).length > 0).length;
      }
    } catch (error: any) {
      throw new Error(error?.message ?? 'Could not build embeddings right now.');
    }
  }

  if (replace && indexed) {
    const keep = sources.map((source) => `${source.sourceType}:${source.sourceId}`);
    // Remove stale chunks that no longer correspond to an existing source.
    const chunks = await ArchiveChunk.find({ family }).select('_id sourceType sourceId').lean();
    const stale = chunks.filter((chunk: any) => !keep.includes(`${chunk.sourceType}:${String(chunk.sourceId)}`));
    if (stale.length) await ArchiveChunk.deleteMany({ _id: { $in: stale.map((chunk: any) => chunk._id) } });
  }

  return { ok: true, indexed, total: sources.length, message: `Indexed ${indexed} of ${sources.length} archive entries.` };
}

/* --------------------------------- search --------------------------------- */

function cosine(a: number[], b: number[]) {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function keywordArchiveSearch(familyId: string, query: string, limit = 8): Promise<ArchiveSearchResult[]> {
  const family = new Types.ObjectId(familyId);
  const rx = new RegExp(escapeRegex(query), 'i');
  const words = query
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length > 2)
    .slice(0, 5);
  const anyWord = words.length ? words.map((word) => new RegExp(escapeRegex(word), 'i')) : [rx];

  const [memories, voices, questions] = await Promise.all([
    Memory.find({ family, $or: [{ title: { $in: anyWord } }, { body: { $in: anyWord } }] }).limit(limit).lean(),
    VoiceNote.find({ family, $or: [{ title: { $in: anyWord } }, { transcript: { $in: anyWord } }, { 'versions.text': { $in: anyWord } }] })
      .limit(limit)
      .lean(),
    FamilyQuestion.find({ family, answer: { $ne: '' }, $or: [{ prompt: { $in: anyWord } }, { answer: { $in: anyWord } }] })
      .limit(limit)
      .lean(),
  ]);

  const hits: ArchiveSearchResult[] = [];
  for (const memory of memories as any[]) {
    hits.push({
      sourceType: 'memory',
      sourceId: String(memory._id),
      title: memory.title,
      text: `${memory.authorName || 'Family member'}: ${memory.body}`.slice(0, 320),
      href: hrefFor('memory'),
      createdAt: memory.createdAt,
      photo: memory.photos?.[0] ?? '',
      score: 0.5,
    });
  }
  for (const voice of voices as any[]) {
    hits.push({
      sourceType: 'voice',
      sourceId: String(voice._id),
      title: voice.title || 'Voice note',
      text: (voice.transcript || '').slice(0, 320),
      href: hrefFor('voice'),
      createdAt: voice.createdAt,
      score: 0.55,
    });
  }
  for (const question of questions as any[]) {
    hits.push({
      sourceType: 'question',
      sourceId: String(question._id),
      title: question.prompt,
      text: question.answer.slice(0, 320),
      href: hrefFor('question'),
      createdAt: question.answeredAt ?? question.createdAt,
      score: 0.45,
    });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export async function semanticArchiveSearch(familyId: string, query: string, limit = 8): Promise<ArchiveSearchResult[]> {
  const family = new Types.ObjectId(familyId);
  const total = await ArchiveChunk.countDocuments({ family });
  if (!total) return [];

  let vector: number[] | null = null;
  if (aiProvider()) {
    try {
      const [embedding] = await embedTexts([query]);
      if (embedding?.length) vector = embedding;
    } catch {
      vector = null;
    }
  }

  if (!vector) {
    // No provider configured (or embedding failed): rank stored chunks by keyword overlap.
    const rx = new RegExp(escapeRegex(query.split(/\s+/)[0] ?? query), 'i');
    const chunks = await ArchiveChunk.find({ family, $or: [{ text: rx }, { title: rx }] }).limit(limit).lean();
    return chunks.map((chunk: any) => ({
      sourceType: chunk.sourceType,
      sourceId: String(chunk.sourceId),
      title: chunk.title,
      text: chunk.text.slice(0, 320),
      href: hrefFor(chunk.sourceType),
      score: 0.4,
    }));
  }

  const chunks = await ArchiveChunk.find({ family, 'embedding.0': { $exists: true } }).limit(4000).lean();
  return chunks
    .map((chunk: any) => ({
      sourceType: chunk.sourceType as ArchiveSourceType,
      sourceId: String(chunk.sourceId),
      title: chunk.title,
      text: chunk.text.slice(0, 360),
      href: hrefFor(chunk.sourceType),
      createdAt: chunk.createdAt,
      score: cosine(vector as number[], chunk.embedding ?? []),
    }))
    .filter((hit) => hit.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export async function searchArchive(familyId: string, query: string, limit = 8) {
  const semantic = await semanticArchiveSearch(familyId, query, limit);
  if (semantic.length) return { results: semantic, mode: 'semantic' as const };
  const keyword = await keywordArchiveSearch(familyId, query, limit);
  return { results: keyword, mode: 'keyword' as const };
}

export function formatSourcesForPrompt(results: ArchiveSearchResult[]) {
  return results
    .map((result, index) => {
      const label = sourceLabel(result.sourceType);
      return `[${index + 1}] (${label}) ${result.title}\n${result.text}`;
    })
    .join('\n\n')
    .slice(0, 12_000);
}
