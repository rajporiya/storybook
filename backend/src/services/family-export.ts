import { Family } from '../models/Family.js';
import { Memory } from '../models/Memory.js';
import { LovedOne } from '../models/LovedOne.js';
import { Album } from '../models/Album.js';
import { Timeline } from '../models/Timeline.js';
import { Capsule } from '../models/Capsule.js';
import { FamilyQuestion } from '../models/FamilyQuestion.js';
import { VoiceNote } from '../models/VoiceNote.js';
import { Book } from '../models/Book.js';
import { PublicStory } from '../models/PublicStory.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { familyMembers } from '../routes/family-helpers.js';
import { buildZip, type ZipEntry } from './zip.js';
import { readMediaBuffer } from './media.js';

/** Full JSON + media ZIP export for one family (used by admin DSAR completion). */
export async function buildFamilyExportZip(familyId: string): Promise<{ buffer: Buffer; familyName: string }> {
  const family = await Family.findById(familyId);
  if (!family) throw new Error('Family not found');
  const [members, memories, lovedOnes, albums, timelines, capsules, questions, voiceNotes, books, assets, stories] = await Promise.all([
    familyMembers(family),
    Memory.find({ family: familyId }).sort({ createdAt: 1 }),
    LovedOne.find({ family: familyId }),
    Album.find({ family: familyId }),
    Timeline.find({ family: familyId }),
    Capsule.find({ family: familyId }),
    FamilyQuestion.find({ family: familyId }),
    VoiceNote.find({ family: familyId }),
    Book.find({ family: familyId }).select('-shareToken'),
    MediaAsset.find({ family: familyId }),
    PublicStory.find({ family: familyId }).select('title body category status publishedAt'),
  ]);
  const entries: ZipEntry[] = [
    {
      name: 'archive.json',
      data: JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          family: { name: family.name, plan: family.plan, createdAt: family.createdAt },
          members,
        },
        null,
        2,
      ),
    },
    { name: 'memories.json', data: JSON.stringify(memories.map((item) => item.toObject()), null, 2) },
    { name: 'voice-notes.json', data: JSON.stringify(voiceNotes.map((item) => item.toObject()), null, 2) },
    { name: 'loved-ones.json', data: JSON.stringify(lovedOnes.map((item) => item.toObject()), null, 2) },
    { name: 'albums.json', data: JSON.stringify(albums.map((item) => item.toObject()), null, 2) },
    { name: 'timelines.json', data: JSON.stringify(timelines.map((item) => item.toObject()), null, 2) },
    { name: 'capsules.json', data: JSON.stringify(capsules.map((item) => item.toObject()), null, 2) },
    { name: 'questions.json', data: JSON.stringify(questions.map((item) => item.toObject()), null, 2) },
    { name: 'books.json', data: JSON.stringify(books.map((item) => item.toObject()), null, 2) },
    { name: 'published-stories.json', data: JSON.stringify(stories.map((item) => item.toObject()), null, 2) },
  ];
  for (const asset of assets) {
    const buffer = await readMediaBuffer(asset);
    if (!buffer) continue;
    entries.push({
      name: `media/${String(asset._id)}.${asset.mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin'}`,
      data: buffer,
    });
  }
  return { buffer: buildZip(entries), familyName: family.name };
}
