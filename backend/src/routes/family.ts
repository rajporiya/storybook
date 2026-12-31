import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireTrialAccess } from '../middleware/trial.js';
import { getTrialStatus } from '../services/trial.js';
import { User } from '../models/User.js';
import { Memory } from '../models/Memory.js';
import { LovedOne } from '../models/LovedOne.js';
import { Album } from '../models/Album.js';
import { Timeline } from '../models/Timeline.js';
import { Capsule } from '../models/Capsule.js';
import { LibraryPhoto } from '../models/LibraryPhoto.js';
import { FamilyQuestion } from '../models/FamilyQuestion.js';
import { Family } from '../models/Family.js';
import { VoiceNote } from '../models/VoiceNote.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { PublicStory } from '../models/PublicStory.js';
import { GuestInvite } from '../models/GuestInvite.js';
import { GuestContribution } from '../models/GuestContribution.js';
import { EventWall } from '../models/EventWall.js';
import { Book } from '../models/Book.js';
import { env } from '../config/env.js';
import { ALL_QUESTIONS, QUESTION_BANK, questionOfTheDay } from '../data/questions.js';
import { ensureFamily, familyMembers, initialsOf } from './family-helpers.js';
import { createNotification, notifyFamily } from '../services/notifications.js';
import { sendInviteEmail, sendMemberCredentialsEmail } from '../services/email.js';
import {
  MB,
  assertFamilyStorageAvailable,
  bytesOf,
  bytesOfList,
  getFamilyStorageBytes,
  getFamilyStorageLimitMb,
  planStorageLimitMb,
} from '../services/storage.js';
import { booksRouter } from './books.js';
import { serializeVoiceNote, voiceRouter } from './voice.js';
import { guestFamilyRouter } from './guest.js';
import { wallsFamilyRouter } from './walls.js';
import { storiesFamilyRouter } from './stories.js';
import { emitToFamily } from '../services/realtime.js';
import { queueIndex, removeArchiveSource } from '../services/archive.js';
import { renderTreePdf } from '../services/pdf.js';
import { buildZip, type ZipEntry } from '../services/zip.js';
import { deleteMediaAsset, readMediaBuffer } from '../services/media.js';
import { removeBookFiles } from '../services/book-files.js';
import { Subscription } from '../models/Subscription.js';
import { Announcement } from '../models/Announcement.js';
import { FeatureFlag } from '../models/FeatureFlag.js';

export const familyRouter = Router();
familyRouter.use(requireAuth);
familyRouter.use(requireTrialAccess);
familyRouter.use('/books', booksRouter);
familyRouter.use('/voice-notes', voiceRouter);
familyRouter.use('/guest-invites', guestFamilyRouter);
familyRouter.use('/walls', wallsFamilyRouter);
familyRouter.use('/stories', storiesFamilyRouter);

const photoField = z.string().max(12_000_000);
const photosField = z.array(photoField).max(10).default([]);

const RELATION_OPTIONS = [
  'Partner',
  'Parent',
  'Child',
  'Sibling',
  'Grandparent',
  'Grandchild',
  'Aunt / Uncle',
  'Cousin',
  'In-law',
  'Friend',
  'Family',
] as const;

async function context(req: AuthedRequest) {
  if (!req.userId) return null;
  const user = await User.findById(req.userId);
  if (!user) return null;
  const family = await ensureFamily(user as any);
  return { user, family };
}

function serializeMemory(memory: any, userId: string, voiceNote?: any) {
  return {
    id: String(memory._id),
    title: memory.title,
    body: memory.body,
    photos: memory.photos ?? [],
    source: memory.source ?? 'memory',
    question: memory.question ?? '',
    visibility: memory.visibility ?? 'family',
    voiceNote: voiceNote ? serializeVoiceNote(voiceNote, userId) : null,
    author: { id: String(memory.owner), name: memory.authorName || 'Family member', initials: initialsOf(memory.authorName || 'Family member') },
    mine: String(memory.owner) === userId,
    hearts: (memory.hearts ?? []).map((id: unknown) => String(id)),
    hearted: (memory.hearts ?? []).some((id: unknown) => String(id) === userId),
    comments: (memory.comments ?? []).map((comment: any) => ({
      id: String(comment._id),
      name: comment.name,
      body: comment.body,
      createdAt: comment.createdAt,
      mine: String(comment.user) === userId,
    })),
    perspectives: (memory.perspectives ?? []).map((entry: any) => ({
      id: String(entry._id),
      name: entry.name,
      body: entry.body,
      createdAt: entry.createdAt,
      mine: String(entry.user) === userId,
    })),
    createdAt: memory.createdAt,
    updatedAt: memory.updatedAt ?? memory.createdAt,
  };
}

async function voiceNotesForMemories(memories: any[]): Promise<Map<string, any>> {
  const ids = memories.map((memory) => memory?.voiceNoteId).filter(Boolean);
  if (!ids.length) return new Map();
  const notes = await VoiceNote.find({ _id: { $in: ids } });
  return new Map(notes.map((note) => [String(note._id), note]));
}

async function serializeMemories(memories: any[], userId: string) {
  const notes = await voiceNotesForMemories(memories);
  return memories.map((memory) =>
    serializeMemory(memory, userId, memory.voiceNoteId ? notes.get(String(memory.voiceNoteId)) : undefined),
  );
}

/** Memories a given member is allowed to see: family-wide ones plus their own private notes. */
function visibleMemoryQuery(familyId: unknown, userId: unknown) {
  return { family: familyId, $or: [{ visibility: { $ne: 'private' } }, { owner: userId }] };
}

function handleError(res: any, error: any, fallback = 'Something went wrong') {
  const message = error?.issues?.[0]?.message ?? error?.message ?? fallback;
  const status = typeof error?.status === 'number' ? error.status : 400;
  res.status(status).json({ error: message });
}

function parsePhoto(value: string) {
  if (value.startsWith('/landing/') || /^https?:\/\//.test(value)) return value;
  if (/^data:image\/(?:jpeg|jpg|png|webp|avif|gif|heic|heif);base64,/i.test(value)) return value;
  throw new Error('Photos must be JPG, PNG or HEIC');
}

function canDelete(ctx: { user: any; family: any }, createdBy: unknown) {
  return String(createdBy) === String(ctx.user._id) || String(ctx.family.owner) === String(ctx.user._id);
}

/* ------------------------------- overview ------------------------------- */

function dayKeyOf(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function computeStreak(days: Set<string>) {
  if (!days.size) return { current: 0, longest: 0, totalDays: 0 };
  let current = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!days.has(dayKeyOf(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(dayKeyOf(cursor))) {
    current += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  const sorted = [...days].sort();
  let longest = 0;
  let run = 0;
  let previous: number | null = null;
  for (const day of sorted) {
    const time = new Date(`${day}T00:00:00`).getTime();
    if (previous !== null && time - previous === 86_400_000) run += 1;
    else run = 1;
    longest = Math.max(longest, run);
    previous = time;
  }
  return { current, longest, totalDays: sorted.length };
}

function monthDayMatches(value: string, now: Date) {
  const match = /^\d{4}[-/](\d{1,2})[-/](\d{1,2})/.exec(String(value ?? ''));
  if (!match) return false;
  return Number(match[1]) === now.getMonth() + 1 && Number(match[2]) === now.getDate();
}

async function activityDays(familyId: unknown): Promise<Set<string>> {
  const [memoryDays, voiceDays] = await Promise.all([
    Memory.aggregate([
      { $match: { family: familyId } },
      { $project: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } } } },
      { $group: { _id: '$day' } },
    ]),
    VoiceNote.aggregate([
      { $match: { family: familyId } },
      { $project: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } } } },
      { $group: { _id: '$day' } },
    ]),
  ]);
  const days = new Set<string>();
  for (const row of [...memoryDays, ...voiceDays] as any[]) if (row?._id) days.add(String(row._id));
  return days;
}

async function onThisDayFor(family: any, userId: string) {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const memories = await Memory.find({
    ...visibleMemoryQuery(family._id, userId),
    createdAt: { $lt: startOfYear },
    $expr: {
      $and: [
        { $eq: [{ $month: '$createdAt' }, now.getMonth() + 1] },
        { $eq: [{ $dayOfMonth: '$createdAt' }, now.getDate()] },
      ],
    },
  })
    .sort({ createdAt: -1 })
    .limit(6);
  return serializeMemories(memories, userId);
}

familyRouter.get('/overview', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { user, family } = ctx;
    const userId = String(user._id);
    const visible = visibleMemoryQuery(family._id, user._id);

    const [members, memories, lovedOnes, albums, photos, capsules, answered, storageUsedBytes, storageLimitMb, voiceNotes, days, onThisDay, lovedOneList] = await Promise.all([
      familyMembers(family),
      Memory.find(visible).sort({ createdAt: -1 }).limit(24),
      LovedOne.countDocuments({ family: family._id }),
      Album.countDocuments({ family: family._id }),
      LibraryPhoto.countDocuments({ family: family._id }),
      Capsule.countDocuments({ family: family._id }),
      FamilyQuestion.countDocuments({ family: family._id, answer: { $ne: '' } }),
      getFamilyStorageBytes(family._id),
      getFamilyStorageLimitMb(family),
      VoiceNote.countDocuments({ family: family._id, $or: [{ visibility: 'family' }, { owner: user._id }] }),
      activityDays(family._id),
      onThisDayFor(family, userId),
      LovedOne.find({ family: family._id }).select('name relationship birthDate deathDate photo').limit(200),
    ]);

    const today = questionOfTheDay(String(family._id));
    const answeredToday = await Memory.findOne({
      family: family._id,
      question: today.prompt,
    });

    const myRole = family.members.find((member) => String(member.user) === userId)?.role ?? 'Member';
    const planLimitMb = planStorageLimitMb(family.plan);
    const now = new Date();
    const todayMoments = (lovedOneList as any[])
      .filter((person) => monthDayMatches(person.birthDate, now) || monthDayMatches(person.deathDate, now))
      .slice(0, 6)
      .map((person) => ({
        id: String(person._id),
        name: person.name,
        relationship: person.relationship,
        event: monthDayMatches(person.birthDate, now) ? 'birthday' : 'anniversary',
        photo: person.photo ?? '',
      }));

    res.json({
      family: {
        id: String(family._id),
        name: family.name,
        plan: family.plan,
        planStatus: family.planStatus ?? null,
        billingCycle: family.billingCycle ?? null,
        planRenewsAt: family.planRenewsAt ?? null,
        inviteCode: family.inviteCode,
        role: myRole,
        createdAt: family.createdAt,
      },
      me: { id: userId, name: user.name, email: user.email, initials: initialsOf(user.name), emailVerified: Boolean(user.emailVerified), twoFactorEnabled: Boolean(user.twoFactorEnabled), locale: user.locale ?? 'en' },
      members,
      relations: Object.fromEntries(family.relations ?? new Map<string, string>()),
      stats: {
        memories: await Memory.countDocuments(visible),
        lovedOnes,
        albums,
        photos,
        capsules,
        answers: answered,
        voiceNotes,
        streak: computeStreak(days),
      },
      storage: {
        usedBytes: storageUsedBytes,
        limitMb: storageLimitMb,
        limitBytes: storageLimitMb * MB,
        planLimitMb,
        planLimitBytes: planLimitMb * MB,
        customLimit: storageLimitMb > planLimitMb,
      },
      question: {
        prompt: today.prompt,
        chapter: today.chapter,
        answered: Boolean(answeredToday),
      },
      latest: await serializeMemories(memories, userId),
      onThisDay,
      todayMoments,
      features: Object.fromEntries(family.flags ?? new Map<string, boolean>()),
      trial: getTrialStatus(user, family),
    });
  } catch (error) {
    handleError(res, error, 'Could not load your family');
  }
});

familyRouter.get('/on-this-day', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const memories = await onThisDayFor(ctx.family, String(ctx.user._id));
    res.json({ memories });
  } catch (error) {
    handleError(res, error, 'Could not look back at this day');
  }
});

familyRouter.patch('/profile', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        name: z.string().trim().min(2, 'Your name is too short').max(80).optional(),
        familyName: z.string().trim().min(2, 'Give your family a name').max(80).optional(),
      })
      .parse(req.body);

    if (data.name) {
      ctx.user.name = data.name;
      await ctx.user.save();
    }
    if (data.familyName) {
      ctx.family.name = data.familyName;
      await ctx.family.save();
    }
    res.json({ ok: true, name: ctx.user.name, familyName: ctx.family.name });
  } catch (error) {
    handleError(res, error, 'Could not save your profile');
  }
});

familyRouter.post('/join', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { code } = z.object({ code: z.string().trim().min(4, 'Enter the family code') }).parse(req.body);
    const target = await Family.findOne({ inviteCode: code.toUpperCase() });
    if (!target) return res.status(404).json({ error: 'That family code was not found' });

    const already = target.members.some((member) => String(member.user) === String(ctx.user._id));
    if (!already) {
      target.members.push({ user: ctx.user._id, role: 'Member', joinedAt: new Date() });
      await target.save();
    }
    ctx.user.familyId = target._id;
    await ctx.user.save();
    res.json({ ok: true, family: { id: String(target._id), name: target.name } });
  } catch (error) {
    handleError(res, error, 'Could not join that family');
  }
});

/* ---------------------------- relationships ----------------------------- */

familyRouter.get('/relations', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    res.json({ relations: Object.fromEntries(ctx.family.relations ?? new Map<string, string>()) });
  } catch (error) {
    handleError(res, error, 'Could not load relationships');
  }
});

familyRouter.put('/relations/:memberId', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { user, family } = ctx;

    // Only the head of the family (its owner) may define or change relationships.
    if (String(family.owner) !== String(user._id)) {
      return res.status(403).json({ error: 'Only the head of the family can change relationships' });
    }

    const { relation } = z
      .object({ relation: z.enum(RELATION_OPTIONS, { errorMap: () => ({ message: 'Choose a valid relationship' }) }) })
      .parse(req.body);

    const memberId = String(req.params.memberId);
    if (memberId === String(user._id)) {
      return res.status(400).json({ error: 'The head of the family has no relationship label' });
    }
    const isMember = family.members.some((member) => String(member.user) === memberId);
    if (!isMember) return res.status(404).json({ error: 'That person is not in this family' });

    const relations = new Map<string, string>(family.relations ?? []);
    relations.set(memberId, relation);
    family.relations = relations;
    await family.save();

    res.json({ relations: Object.fromEntries(relations) });
  } catch (error) {
    handleError(res, error, 'Could not update that relationship');
  }
});

/* ------------------------------- memories ------------------------------- */

async function serializedMemoryWithVoice(memory: any, userId: string) {
  const note = memory.voiceNoteId ? await VoiceNote.findOne({ _id: memory.voiceNoteId, family: memory.family }) : null;
  return serializeMemory(memory, userId, note);
}

function broadcastMemoryEvent(familyId: unknown, event: string, memory: any, voiceNote?: any) {
  emitToFamily(String(familyId), event, { memory: serializeMemory(memory, '__broadcast__', voiceNote) });
}

async function linkVoiceNoteToMemory(familyId: unknown, memory: any, voiceNoteId: unknown, userId: string) {
  if (!voiceNoteId || !/^[a-f0-9]{24}$/i.test(String(voiceNoteId))) return null;
  const note = await VoiceNote.findOne({ _id: voiceNoteId as any, family: familyId });
  if (!note) {
    throw Object.assign(new Error('That voice note was not found'), { status: 404 });
  }
  if (String(note.owner) !== userId) {
    const family = await Family.findById(familyId).select('owner');
    if (!family || String(family.owner) !== userId) {
      throw Object.assign(new Error('Only the person who recorded that voice note can attach it'), { status: 403 });
    }
  }
  note.linkedType = 'memory';
  note.linkedId = memory._id;
  await note.save();
  memory.voiceNoteId = note._id;
  return note;
}

familyRouter.get('/memories', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const filter = String(req.query.filter ?? 'all');
    const query: Record<string, unknown> = visibleMemoryQuery(ctx.family._id, ctx.user._id);
    if (filter === 'mine') query.owner = ctx.user._id;
    if (filter === 'questions') query.source = 'question';

    const memories = await Memory.find(query).sort({ createdAt: -1 }).limit(200);
    res.json({ memories: await serializeMemories(memories, String(ctx.user._id)) });
  } catch (error) {
    handleError(res, error, 'Could not load your memories');
  }
});

familyRouter.post('/memories', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        title: z.string().trim().min(1, 'Add a title for your memory').max(120, 'That title is too long'),
        body: z.string().trim().min(1, 'Write a few words about your memory').max(5000, 'That memory is too long'),
        photos: photosField,
        question: z.string().max(400).optional(),
        visibility: z.enum(['family', 'private']).optional(),
        voiceNoteId: z.string().max(40).optional(),
      })
      .parse(req.body);

    const photos = data.photos.map(parsePhoto);
    await assertFamilyStorageAvailable(ctx.family, bytesOfList(photos));
    const memory = await Memory.create({
      family: ctx.family._id,
      owner: ctx.user._id,
      authorName: ctx.user.name,
      title: data.title,
      body: data.body,
      photos,
      source: data.question ? 'question' : 'memory',
      question: data.question ?? '',
      visibility: data.visibility ?? 'family',
    });
    const linkedNote = await linkVoiceNoteToMemory(ctx.family._id, memory, data.voiceNoteId, String(ctx.user._id));
    if (linkedNote) await memory.save();

    queueIndex(String(ctx.family._id), {
      sourceType: 'memory',
      sourceId: String(memory._id),
      title: memory.title,
      text: `By ${memory.authorName}. ${memory.body}`,
    });
    if (linkedNote?.transcript) {
      queueIndex(String(ctx.family._id), {
        sourceType: 'voice',
        sourceId: String(linkedNote._id),
        title: linkedNote.title,
        text: `Spoken by ${linkedNote.ownerName}. ${linkedNote.transcript}`,
      });
    }

    if (memory.visibility !== 'private') {
      await notifyFamily(ctx.family, {
        excludeUserId: String(ctx.user._id),
        actor: ctx.user._id,
        actorName: ctx.user.name,
        type: 'memory',
        title: `${ctx.user.name} added a memory`,
        body: data.title,
        link: '/dashboard/memories',
      });
    }
    broadcastMemoryEvent(ctx.family._id, 'memory:created', memory, linkedNote);
    res.status(201).json({ memory: serializeMemory(memory, String(ctx.user._id), linkedNote) });
  } catch (error) {
    handleError(res, error, 'Could not save your memory');
  }
});

familyRouter.patch('/memories/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const memory = await Memory.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!memory) return res.status(404).json({ error: 'That memory was not found' });
    if (String(memory.owner) !== String(ctx.user._id) && String(ctx.family.owner) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the person who shared it can edit it' });
    }
    const data = z
      .object({
        title: z.string().trim().min(1, 'Add a title for your memory').max(120).optional(),
        body: z.string().trim().min(1, 'Write a few words about your memory').max(5000).optional(),
        photos: z.array(photoField).max(10).optional(),
        visibility: z.enum(['family', 'private']).optional(),
        voiceNoteId: z.string().max(40).nullable().optional(),
      })
      .parse(req.body ?? {});

    if (data.photos !== undefined) {
      const photos = data.photos.map(parsePhoto);
      const added = Math.max(0, bytesOfList(photos) - bytesOfList(memory.photos ?? []));
      await assertFamilyStorageAvailable(ctx.family, added);
      memory.photos = photos as any;
    }
    if (data.title !== undefined) memory.title = data.title;
    if (data.body !== undefined) memory.body = data.body;
    if (data.visibility !== undefined) memory.visibility = data.visibility;

    const previousNoteId = memory.voiceNoteId ?? null;
    if (data.voiceNoteId !== undefined) {
      if (!data.voiceNoteId) {
        memory.voiceNoteId = null as any;
        if (previousNoteId) {
          await VoiceNote.updateOne(
            { _id: previousNoteId, linkedType: 'memory', linkedId: memory._id },
            { $set: { linkedType: 'none', linkedId: null } },
          ).catch(() => undefined);
        }
      } else {
        const note = await linkVoiceNoteToMemory(ctx.family._id, memory, data.voiceNoteId, String(ctx.user._id));
        if (note && previousNoteId && String(previousNoteId) !== String(note._id)) {
          await VoiceNote.updateOne(
            { _id: previousNoteId, linkedType: 'memory', linkedId: memory._id },
            { $set: { linkedType: 'none', linkedId: null } },
          ).catch(() => undefined);
        }
        if (note) memory.voiceNoteId = note._id;
      }
    }
    await memory.save();
    queueIndex(String(ctx.family._id), {
      sourceType: 'memory',
      sourceId: String(memory._id),
      title: memory.title,
      text: `By ${memory.authorName}. ${memory.body}`,
    });
    const voiceNote = memory.voiceNoteId ? await VoiceNote.findById(memory.voiceNoteId) : null;
    broadcastMemoryEvent(ctx.family._id, 'memory:updated', memory, voiceNote);
    res.json({ memory: serializeMemory(memory, String(ctx.user._id), voiceNote) });
  } catch (error) {
    handleError(res, error, 'Could not update that memory');
  }
});

familyRouter.post('/memories/:id/heart', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const memory = await Memory.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!memory) return res.status(404).json({ error: 'That memory was not found' });
    if (memory.visibility === 'private' && String(memory.owner) !== String(ctx.user._id) && String(ctx.family.owner) !== String(ctx.user._id)) {
      return res.status(404).json({ error: 'That memory was not found' });
    }

    const index = memory.hearts.findIndex((id) => String(id) === String(ctx.user._id));
    const adding = index < 0;
    if (index >= 0) memory.hearts.splice(index, 1);
    else memory.hearts.push(ctx.user._id);
    await memory.save();
    if (adding && String(memory.owner) !== String(ctx.user._id)) {
      await createNotification({
        family: ctx.family._id,
        recipient: memory.owner,
        actor: ctx.user._id,
        actorName: ctx.user.name,
        type: 'heart',
        title: `${ctx.user.name} loved your memory`,
        body: memory.title,
        link: '/dashboard/memories',
      });
    }
    broadcastMemoryEvent(ctx.family._id, 'memory:updated', memory);
    res.json({ memory: await serializedMemoryWithVoice(memory, String(ctx.user._id)) });
  } catch (error) {
    handleError(res, error, 'Could not update that heart');
  }
});

familyRouter.post('/memories/:id/comments', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { body } = z.object({ body: z.string().trim().min(1, 'Add a comment first').max(2000) }).parse(req.body);
    const memory = await Memory.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!memory) return res.status(404).json({ error: 'That memory was not found' });
    if (memory.visibility === 'private' && String(memory.owner) !== String(ctx.user._id)) {
      return res.status(404).json({ error: 'That memory was not found' });
    }
    memory.comments.push({ user: ctx.user._id, name: ctx.user.name, body, createdAt: new Date() });
    await memory.save();
    const mentionMatches = body.match(/@([\p{L}\p{N}._-]+)/gu) ?? [];
    if (mentionMatches.length) {
      const members = await familyMembers(ctx.family);
      const mentioned = new Set<string>();
      for (const raw of mentionMatches.slice(0, 5)) {
        const handle = raw.slice(1).toLowerCase().replace(/[._-]+/g, ' ');
        const match = members.find(
          (member) =>
            member.id !== String(ctx.user._id) &&
            (member.name.toLowerCase() === handle ||
              member.name.toLowerCase().split(/\s+/)[0] === handle ||
              member.email.toLowerCase().split('@')[0] === raw.slice(1).toLowerCase()),
        );
        if (match && !mentioned.has(match.id)) {
          mentioned.add(match.id);
          await createNotification({
            family: ctx.family._id,
            recipient: match.id,
            actor: ctx.user._id,
            actorName: ctx.user.name,
            type: 'comment',
            title: `${ctx.user.name} mentioned you`,
            body: `${memory.title}: ${body.slice(0, 140)}`,
            link: '/dashboard/memories',
          });
        }
      }
    }
    if (String(memory.owner) !== String(ctx.user._id)) {
      await createNotification({
        family: ctx.family._id,
        recipient: memory.owner,
        actor: ctx.user._id,
        actorName: ctx.user.name,
        type: 'comment',
        title: `${ctx.user.name} commented on your memory`,
        body: memory.title,
        link: '/dashboard/memories',
      });
    }
    broadcastMemoryEvent(ctx.family._id, 'memory:updated', memory);
    res.json({ memory: await serializedMemoryWithVoice(memory, String(ctx.user._id)) });
  } catch (error) {
    handleError(res, error, 'Could not add that comment');
  }
});

familyRouter.delete('/memories/:id/comments/:commentId', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const memory = await Memory.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!memory) return res.status(404).json({ error: 'That memory was not found' });
    const comment = memory.comments.find((item) => String(item._id) === req.params.commentId);
    if (!comment) return res.status(404).json({ error: 'That comment was not found' });
    if (String(comment.user) !== String(ctx.user._id) && String(ctx.family.owner) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the person who wrote it can delete it' });
    }
    memory.comments.splice(memory.comments.indexOf(comment), 1);
    await memory.save();
    broadcastMemoryEvent(ctx.family._id, 'memory:updated', memory);
    res.json({ memory: await serializedMemoryWithVoice(memory, String(ctx.user._id)) });
  } catch (error) {
    handleError(res, error, 'Could not delete that comment');
  }
});

familyRouter.post('/memories/:id/perspectives', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { body } = z.object({ body: z.string().trim().min(1, 'Write your version first').max(5000) }).parse(req.body);
    const memory = await Memory.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!memory) return res.status(404).json({ error: 'That memory was not found' });
    memory.perspectives.push({ user: ctx.user._id, name: ctx.user.name, body, createdAt: new Date() });
    await memory.save();
    if (String(memory.owner) !== String(ctx.user._id)) {
      await createNotification({
        family: ctx.family._id,
        recipient: memory.owner,
        actor: ctx.user._id,
        actorName: ctx.user.name,
        type: 'comment',
        title: `${ctx.user.name} shared a version of your memory`,
        body: memory.title,
        link: '/dashboard/memories',
      });
    }
    broadcastMemoryEvent(ctx.family._id, 'memory:updated', memory);
    res.json({ memory: await serializedMemoryWithVoice(memory, String(ctx.user._id)) });
  } catch (error) {
    handleError(res, error, 'Could not add your version');
  }
});

familyRouter.delete('/memories/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const memory = await Memory.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!memory) return res.status(404).json({ error: 'That memory was not found' });
    if (String(memory.owner) !== String(ctx.user._id) && String(ctx.family.owner) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the person who shared it can delete it' });
    }
    if (memory.voiceNoteId) {
      await VoiceNote.updateOne(
        { _id: memory.voiceNoteId, linkedType: 'memory', linkedId: memory._id },
        { $set: { linkedType: 'none', linkedId: null } },
      ).catch(() => undefined);
    }
    await removeArchiveSource(String(ctx.family._id), 'memory', String(memory._id));
    await memory.deleteOne();
    emitToFamily(String(ctx.family._id), 'memory:deleted', { id: String(memory._id) });
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, 'Could not delete that memory');
  }
});

/* ------------------------------ loved ones ------------------------------ */

function serializeLovedOne(entry: any) {
  return {
    id: String(entry._id),
    name: entry.name,
    relationship: entry.relationship,
    birthDate: entry.birthDate,
    deathDate: entry.deathDate,
    photo: entry.photo,
    earlyYears: entry.earlyYears,
    importantMoments: entry.importantMoments,
    specialMemories: entry.specialMemories,
    whoTheyAre: entry.whoTheyAre,
    createdAt: entry.createdAt,
  };
}

familyRouter.get('/loved-ones', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const entries = await LovedOne.find({ family: ctx.family._id }).sort({ name: 1 });
    res.json({ lovedOnes: entries.map(serializeLovedOne) });
  } catch (error) {
    handleError(res, error, 'Could not load your loved ones');
  }
});

const lovedOneSchema = z.object({
  name: z.string().trim().min(1, 'Add their name').max(80),
  relationship: z.string().max(80).optional(),
  birthDate: z.string().max(40).optional(),
  deathDate: z.string().max(40).optional(),
  photo: z.string().max(12_000_000).optional(),
  earlyYears: z.string().max(8000).optional(),
  importantMoments: z.string().max(8000).optional(),
  specialMemories: z.string().max(8000).optional(),
  whoTheyAre: z.string().max(8000).optional(),
});

familyRouter.post('/loved-ones', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = lovedOneSchema.parse(req.body);
    const photo = data.photo ? parsePhoto(data.photo) : '';
    await assertFamilyStorageAvailable(ctx.family, bytesOf(photo));
    const entry = await LovedOne.create({ ...data, photo, family: ctx.family._id, createdBy: ctx.user._id });
    res.status(201).json({ lovedOne: serializeLovedOne(entry) });
  } catch (error) {
    handleError(res, error, 'Could not save this person');
  }
});

familyRouter.patch('/loved-ones/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const field = z
      .object({
        name: z.string().trim().min(1).max(80).optional(),
        relationship: z.string().max(80).optional(),
        birthDate: z.string().max(40).optional(),
        deathDate: z.string().max(40).optional(),
        photo: z.string().max(12_000_000).optional(),
        earlyYears: z.string().max(8000).optional(),
        importantMoments: z.string().max(8000).optional(),
        specialMemories: z.string().max(8000).optional(),
        whoTheyAre: z.string().max(8000).optional(),
      })
      .parse(req.body);
    const entry = await LovedOne.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!entry) return res.status(404).json({ error: 'That person was not found' });
    let nextPhoto = field.photo;
    if (nextPhoto !== undefined) {
      nextPhoto = nextPhoto ? parsePhoto(nextPhoto) : '';
      const addedBytes = Math.max(0, bytesOf(nextPhoto) - bytesOf(entry.photo));
      await assertFamilyStorageAvailable(ctx.family, addedBytes);
    }
    Object.assign(entry, field);
    if (nextPhoto !== undefined) entry.photo = nextPhoto;
    await entry.save();
    res.json({ lovedOne: serializeLovedOne(entry) });
  } catch (error) {
    handleError(res, error, 'Could not update this person');
  }
});

familyRouter.delete('/loved-ones/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const entry = await LovedOne.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!entry) return res.status(404).json({ error: 'That person was not found' });
    if (!canDelete(ctx, entry.createdBy)) {
      return res.status(403).json({ error: 'Only the person who added this page can delete it' });
    }
    await entry.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, 'Could not delete this person');
  }
});

/* -------------------------------- albums -------------------------------- */

function serializeAlbum(album: any) {
  return {
    id: String(album._id),
    title: album.title,
    description: album.description,
    cover: album.cover || album.photos?.[0]?.url || '',
    photos: (album.photos ?? []).map((photo: any) => ({
      id: String(photo._id),
      url: photo.url,
      caption: photo.caption,
      date: photo.date,
    })),
    createdAt: album.createdAt,
  };
}

familyRouter.get('/albums', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const albums = await Album.find({ family: ctx.family._id }).sort({ createdAt: -1 });
    res.json({ albums: albums.map(serializeAlbum) });
  } catch (error) {
    handleError(res, error, 'Could not load your albums');
  }
});

familyRouter.post('/albums', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        title: z.string().trim().min(1, 'Give the album a name').max(120),
        description: z.string().max(600).optional(),
        photos: photosField,
      })
      .parse(req.body);
    const photos = data.photos.map((url) => ({ url: parsePhoto(url), caption: '', date: '' }));
    await assertFamilyStorageAvailable(ctx.family, bytesOfList(photos));
    const album = await Album.create({
      family: ctx.family._id,
      createdBy: ctx.user._id,
      title: data.title,
      description: data.description ?? '',
      cover: photos[0]?.url ?? '',
      photos,
    });
    res.status(201).json({ album: serializeAlbum(album) });
  } catch (error) {
    handleError(res, error, 'Could not create that album');
  }
});

familyRouter.post('/albums/:id/photos', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z.object({ photos: photosField }).parse(req.body);
    const album = await Album.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!album) return res.status(404).json({ error: 'That album was not found' });
    const urls = data.photos.map(parsePhoto);
    await assertFamilyStorageAvailable(ctx.family, bytesOfList(urls));
    urls.forEach((url) => album.photos.push({ url, caption: '', date: '' }));
    if (!album.cover && album.photos[0]) album.cover = album.photos[0].url;
    await album.save();
    res.json({ album: serializeAlbum(album) });
  } catch (error) {
    handleError(res, error, 'Could not add those photos');
  }
});

familyRouter.patch('/albums/:id/photos/:photoId', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z.object({ caption: z.string().max(600).optional(), date: z.string().max(40).optional() }).parse(req.body);
    const album = await Album.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!album) return res.status(404).json({ error: 'That album was not found' });
    const photo = album.photos.find((item) => String(item._id) === req.params.photoId);
    if (!photo) return res.status(404).json({ error: 'That photo was not found' });
    if (data.caption !== undefined) photo.caption = data.caption;
    if (data.date !== undefined) photo.date = data.date;
    await album.save();
    res.json({ album: serializeAlbum(album) });
  } catch (error) {
    handleError(res, error, 'Could not update that photo');
  }
});

familyRouter.delete('/albums/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const album = await Album.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!album) return res.status(404).json({ error: 'That album was not found' });
    if (!canDelete(ctx, album.createdBy)) {
      return res.status(403).json({ error: 'Only the person who made this album can delete it' });
    }
    await album.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, 'Could not delete that album');
  }
});

/* ------------------------------- timelines ------------------------------ */

function serializeTimeline(timeline: any) {
  return {
    id: String(timeline._id),
    title: timeline.title,
    events: (timeline.events ?? [])
      .map((event: any) => ({
        id: String(event._id),
        title: event.title,
        date: event.date,
        place: event.place,
        description: event.description,
        photo: event.photo,
      }))
      .sort((a: any, b: any) => String(a.date).localeCompare(String(b.date))),
    createdAt: timeline.createdAt,
  };
}

familyRouter.get('/timelines', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const timelines = await Timeline.find({ family: ctx.family._id }).sort({ createdAt: 1 });
    res.json({ timelines: timelines.map(serializeTimeline) });
  } catch (error) {
    handleError(res, error, 'Could not load your timelines');
  }
});

familyRouter.post('/timelines', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { title } = z.object({ title: z.string().trim().min(1, 'Give the timeline a name').max(120) }).parse(req.body);
    const timeline = await Timeline.create({ family: ctx.family._id, createdBy: ctx.user._id, title, events: [] });
    res.status(201).json({ timeline: serializeTimeline(timeline) });
  } catch (error) {
    handleError(res, error, 'Could not create that timeline');
  }
});

familyRouter.post('/timelines/:id/events', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        title: z.string().trim().min(1, 'Add a title for this moment').max(160),
        date: z.string().max(40).optional(),
        place: z.string().max(160).optional(),
        description: z.string().max(4000).optional(),
        photo: z.string().max(12_000_000).optional(),
      })
      .parse(req.body);
    const timeline = await Timeline.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!timeline) return res.status(404).json({ error: 'That timeline was not found' });
    const photo = data.photo ? parsePhoto(data.photo) : '';
    await assertFamilyStorageAvailable(ctx.family, bytesOf(photo));
    timeline.events.push({
      title: data.title,
      date: data.date ?? '',
      place: data.place ?? '',
      description: data.description ?? '',
      photo,
    });
    await timeline.save();
    res.json({ timeline: serializeTimeline(timeline) });
  } catch (error) {
    handleError(res, error, 'Could not add that moment');
  }
});

familyRouter.delete('/timelines/:id/events/:eventId', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const timeline = await Timeline.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!timeline) return res.status(404).json({ error: 'That timeline was not found' });
    if (!canDelete(ctx, timeline.createdBy)) {
      return res.status(403).json({ error: 'Only the person who added this timeline can change it' });
    }
    const event = timeline.events.find((item) => String(item._id) === req.params.eventId);
    if (!event) return res.status(404).json({ error: 'That moment was not found' });
    timeline.events.splice(timeline.events.indexOf(event), 1);
    await timeline.save();
    res.json({ timeline: serializeTimeline(timeline) });
  } catch (error) {
    handleError(res, error, 'Could not delete that moment');
  }
});

/* ------------------------------- capsules ------------------------------- */

familyRouter.get('/capsules', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const capsules = await Capsule.find({ family: ctx.family._id }).sort({ openAt: 1 });
    res.json({
      capsules: capsules.map((capsule) => {
        const locked = new Date(capsule.openAt).getTime() > Date.now();
        return {
          id: String(capsule._id),
          title: capsule.title,
          openAt: capsule.openAt,
          createdAt: capsule.createdAt,
          locked,
          cover: capsule.photos[0] ?? '',
          letter: locked ? '' : capsule.letter,
          photos: locked ? [] : capsule.photos,
          photoCount: capsule.photos.length,
        };
      }),
    });
  } catch (error) {
    handleError(res, error, 'Could not load your capsules');
  }
});

familyRouter.post('/capsules', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        title: z.string().trim().min(1, 'Give the capsule a name').max(120),
        letter: z.string().max(8000).optional(),
        photos: photosField,
        openAt: z.string().min(1, 'Choose the day it opens'),
      })
      .parse(req.body);
    const openAt = new Date(data.openAt);
    if (Number.isNaN(openAt.getTime())) return res.status(400).json({ error: 'Choose a valid opening date' });
    const photos = data.photos.map(parsePhoto);
    await assertFamilyStorageAvailable(ctx.family, bytesOfList(photos));
    const capsule = await Capsule.create({
      family: ctx.family._id,
      createdBy: ctx.user._id,
      title: data.title,
      letter: data.letter ?? '',
      photos,
      openAt,
    });
    res.status(201).json({
      capsule: {
        id: String(capsule._id),
        title: capsule.title,
        openAt: capsule.openAt,
        createdAt: capsule.createdAt,
        locked: openAt.getTime() > Date.now(),
        cover: capsule.photos[0] ?? '',
        letter: openAt.getTime() > Date.now() ? '' : capsule.letter,
        photos: openAt.getTime() > Date.now() ? [] : capsule.photos,
        photoCount: capsule.photos.length,
      },
    });
  } catch (error) {
    handleError(res, error, 'Could not seal that capsule');
  }
});

familyRouter.delete('/capsules/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const capsule = await Capsule.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!capsule) return res.status(404).json({ error: 'That capsule was not found' });
    if (!canDelete(ctx, capsule.createdBy)) {
      return res.status(403).json({ error: 'Only the person who sealed this capsule can delete it' });
    }
    if (new Date(capsule.openAt).getTime() > Date.now()) {
      return res.status(403).json({ error: 'A sealed capsule cannot be opened or deleted until its date' });
    }
    await capsule.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, 'Could not delete that capsule');
  }
});

/* -------------------------------- library ------------------------------- */

familyRouter.get('/library', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const photos = await LibraryPhoto.find({ family: ctx.family._id }).sort({ createdAt: -1 });
    const folders = Array.from(new Set(photos.map((photo) => photo.folder || 'Uncategorised'))).sort();
    res.json({
      photos: photos.map((photo) => ({
        id: String(photo._id),
        photo: photo.photo,
        caption: photo.caption,
        folder: photo.folder,
        createdAt: photo.createdAt,
      })),
      folders,
    });
  } catch (error) {
    handleError(res, error, 'Could not load your library');
  }
});

familyRouter.post('/library', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        photos: photosField,
        folder: z.string().trim().max(80).optional(),
        caption: z.string().max(600).optional(),
      })
      .parse(req.body);
    if (!data.photos.length) return res.status(400).json({ error: 'Choose at least one photo' });
    const photos = data.photos.map(parsePhoto);
    await assertFamilyStorageAvailable(ctx.family, bytesOfList(photos));
    const created = await LibraryPhoto.insertMany(
      photos.map((photo) => ({
        family: ctx.family._id,
        createdBy: ctx.user._id,
        photo,
        caption: data.caption ?? '',
        folder: data.folder?.trim() || 'Uncategorised',
      })),
    );
    res.status(201).json({
      photos: created.map((photo) => ({
        id: String(photo._id),
        photo: photo.photo,
        caption: photo.caption,
        folder: photo.folder,
        createdAt: photo.createdAt,
      })),
    });
  } catch (error) {
    handleError(res, error, 'Could not add those photos');
  }
});

familyRouter.delete('/library/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const photo = await LibraryPhoto.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!photo) return res.status(404).json({ error: 'That photo was not found' });
    if (!canDelete(ctx, photo.createdBy)) {
      return res.status(403).json({ error: 'Only the person who added this photo can delete it' });
    }
    await photo.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, 'Could not delete that photo');
  }
});

/* ------------------------------- questions ------------------------------ */

familyRouter.get('/questions/bank', (_req, res) => {
  res.json({ chapters: QUESTION_BANK, total: ALL_QUESTIONS.length });
});

familyRouter.get('/questions', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const questions = await FamilyQuestion.find({ family: ctx.family._id }).sort({ createdAt: -1 });
    res.json({
      questions: questions.map((question) => ({
        id: String(question._id),
        prompt: question.prompt,
        chapter: question.chapter,
        askedTo: question.askedTo,
        answer: question.answer,
        answeredByName: question.answeredByName,
        answeredAt: question.answeredAt,
        createdAt: question.createdAt,
        mine: String(question.createdBy) === String(ctx.user._id),
      })),
    });
  } catch (error) {
    handleError(res, error, 'Could not load your questions');
  }
});

familyRouter.post('/questions', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        prompt: z.string().trim().min(1, 'Choose a question').max(400),
        chapter: z.string().trim().max(80).optional(),
        askedTo: z.string().trim().max(120).optional(),
      })
      .parse(req.body);
    const question = await FamilyQuestion.create({
      family: ctx.family._id,
      createdBy: ctx.user._id,
      prompt: data.prompt,
      chapter: data.chapter ?? 'Only You Would Know',
      askedTo: data.askedTo ?? '',
    });

    const target = data.askedTo
      ? (await familyMembers(ctx.family)).find(
          (member) =>
            member.id !== String(ctx.user._id) &&
            member.name.toLowerCase() === data.askedTo!.trim().toLowerCase(),
        )
      : null;

    const notification = {
      actor: ctx.user._id,
      actorName: ctx.user.name,
      type: 'question' as const,
      body: data.prompt,
      link: '/dashboard/questions',
    };
    if (target) {
      await createNotification({
        ...notification,
        family: ctx.family._id,
        recipient: target.id,
        title: `${ctx.user.name} asked you a question`,
      });
    } else {
      await notifyFamily(ctx.family, {
        ...notification,
        excludeUserId: String(ctx.user._id),
        title: `${ctx.user.name} asked the family a question`,
      });
    }

    res.status(201).json({
      question: {
        id: String(question._id),
        prompt: question.prompt,
        chapter: question.chapter,
        askedTo: question.askedTo,
        answer: '',
        answeredByName: '',
        answeredAt: null,
        createdAt: question.createdAt,
        mine: true,
      },
    });
  } catch (error) {
    handleError(res, error, 'Could not send that question');
  }
});

familyRouter.post('/questions/:id/answer', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { answer } = z.object({ answer: z.string().trim().min(1, 'Write your answer first').max(5000) }).parse(req.body);
    const question = await FamilyQuestion.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!question) return res.status(404).json({ error: 'That question was not found' });

    question.answer = answer;
    question.answeredBy = ctx.user._id;
    question.answeredByName = ctx.user.name;
    question.answeredAt = new Date();
    await question.save();

    const memory = await Memory.create({
      family: ctx.family._id,
      owner: ctx.user._id,
      authorName: ctx.user.name,
      title: question.prompt,
      body: answer,
      photos: [],
      source: 'question',
      question: question.prompt,
    });

    queueIndex(String(ctx.family._id), {
      sourceType: 'memory',
      sourceId: String(memory._id),
      title: memory.title,
      text: `By ${memory.authorName}. ${memory.body}`,
    });
    queueIndex(String(ctx.family._id), {
      sourceType: 'question',
      sourceId: String(question._id),
      title: question.prompt,
      text: `Q: ${question.prompt}\nA: ${answer}${question.answeredByName ? `\nAnswered by ${question.answeredByName}` : ''}`,
    });
    emitToFamily(String(ctx.family._id), 'memory:created', { memory: serializeMemory(memory, '__broadcast__') });

    if (String(question.createdBy) !== String(ctx.user._id)) {
      await createNotification({
        family: ctx.family._id,
        recipient: question.createdBy,
        actor: ctx.user._id,
        actorName: ctx.user.name,
        type: 'question',
        title: `${ctx.user.name} answered your question`,
        body: question.prompt,
        link: '/dashboard/questions',
      });
    }

    res.json({
      question: {
        id: String(question._id),
        prompt: question.prompt,
        chapter: question.chapter,
        askedTo: question.askedTo,
        answer: question.answer,
        answeredByName: question.answeredByName,
        answeredAt: question.answeredAt,
        createdAt: question.createdAt,
        mine: String(question.createdBy) === String(ctx.user._id),
      },
      memory: serializeMemory(memory, String(ctx.user._id)),
    });
  } catch (error) {
    handleError(res, error, 'Could not save that answer');
  }
});

familyRouter.delete('/questions/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const question = await FamilyQuestion.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!question) return res.status(404).json({ error: 'That question was not found' });
    if (!canDelete(ctx, question.createdBy)) {
      return res.status(403).json({ error: 'Only the person who sent this question can delete it' });
    }
    await question.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, 'Could not delete that question');
  }
});

/* --------------------------------- search ------------------------------- */

familyRouter.get('/search', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const query = String(req.query.q ?? '').trim();
    if (!query) return res.json({ results: [] });
    const safe = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(safe, 'i');

    const [memories, lovedOnes, albums, timelines, capsules, photos, voiceNotes] = await Promise.all([
      Memory.find({ ...visibleMemoryQuery(ctx.family._id, ctx.user._id), $or: [{ title: rx }, { body: rx }] }).limit(6),
      LovedOne.find({ family: ctx.family._id, $or: [{ name: rx }, { relationship: rx }] }).limit(6),
      Album.find({ family: ctx.family._id, $or: [{ title: rx }, { description: rx }] }).limit(6),
      Timeline.find({ family: ctx.family._id, $or: [{ title: rx }, { 'events.title': rx }, { 'events.description': rx }] }).limit(6),
      Capsule.find({ family: ctx.family._id, title: rx, openAt: { $lte: new Date() } }).limit(6),
      LibraryPhoto.find({ family: ctx.family._id, $or: [{ caption: rx }, { folder: rx }] }).limit(6),
      VoiceNote.find({
        family: ctx.family._id,
        $or: [{ visibility: 'family' }, { owner: ctx.user._id }],
        $and: [{ $or: [{ title: rx }, { transcript: rx }, { 'versions.text': rx }] }],
      })
        .limit(6)
        .lean(),
    ]);

    const results = [
      ...memories.map((memory) => ({ type: 'Memory', title: memory.title, subtitle: memory.body.slice(0, 90), photo: memory.photos[0] ?? '', href: '/dashboard/memories' })),
      ...voiceNotes.map((note: any) => ({
        type: 'Voice note',
        title: note.title || 'Voice note',
        subtitle: (note.transcript || `${note.durationSec ?? 0}s recording`).slice(0, 90),
        photo: '',
        href: '/dashboard/voice',
      })),
      ...lovedOnes.map((entry) => ({ type: 'Loved one', title: entry.name, subtitle: entry.relationship, photo: entry.photo, href: '/dashboard/loved-ones' })),
      ...albums.map((album) => ({ type: 'Album', title: album.title, subtitle: album.description, photo: album.cover, href: '/dashboard/photos' })),
      ...timelines.map((timeline) => ({ type: 'Timeline', title: timeline.title, subtitle: `${timeline.events.length} moments`, photo: '', href: '/dashboard/timeline' })),
      ...capsules.map((capsule) => ({ type: 'Capsule', title: capsule.title, subtitle: `Opens ${new Date(capsule.openAt).toLocaleDateString()}`, photo: '', href: '/dashboard/capsules' })),
      ...photos.map((photo) => ({ type: 'Library', title: photo.caption || photo.folder, subtitle: photo.folder, photo: photo.photo, href: '/dashboard/photos' })),
    ];

    res.json({ results: results.slice(0, 30) });
  } catch (error) {
    handleError(res, error, 'Could not search your family');
  }
});

/* -------------------------------- members ------------------------------- */

familyRouter.get('/members', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    res.json({ members: await familyMembers(ctx.family) });
  } catch (error) {
    handleError(res, error, 'Could not load your family');
  }
});

familyRouter.post('/members/add', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });

    const myMembership = ctx.family.members.find((member) => String(member.user) === String(ctx.user._id));
    const isHead = String(ctx.family.owner) === String(ctx.user._id) || myMembership?.role === 'Owner';
    if (!isHead && myMembership?.role !== 'Admin') {
      return res.status(403).json({ error: 'Only the family head or an admin can add members' });
    }

    const data = z
      .object({
        name: z.string().trim().min(2, 'Enter their name').max(80, 'That name is too long'),
        email: z.string().trim().toLowerCase().email('Enter a valid email'),
        password: z.string().min(8, 'Give them a password with at least 8 characters').max(100),
      })
      .parse(req.body);

    const existing = await User.findOne({ email: data.email });
    if (existing) {
      const already = ctx.family.members.some((member) => String(member.user) === String(existing._id));
      if (already) return res.status(409).json({ error: `${existing.name} is already in ${ctx.family.name}` });
      return res.status(409).json({
        error: 'That email already has a StoryBook account. Send them the invite link above so they can join with their own login.',
      });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    let member;
    try {
      member = await User.create({
        name: data.name,
        email: data.email,
        passwordHash,
        onboardingCompleted: true,
        familyId: ctx.family._id,
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        return res.status(409).json({
          error: 'That email already has a StoryBook account. Send them the invite link above so they can join with their own login.',
        });
      }
      throw error;
    }

    ctx.family.members.push({ user: member._id, role: 'Member', joinedAt: new Date() } as any);
    await ctx.family.save();

    await createNotification({
      family: ctx.family._id,
      recipient: member._id,
      actor: ctx.user._id,
      actorName: ctx.user.name,
      type: 'member',
      title: `Welcome to ${ctx.family.name}`,
      body: `${ctx.user.name} added you to the family library.`,
      link: '/dashboard/our-family',
      dedupeKey: `welcome:${String(member._id)}:${String(ctx.family._id)}`,
    });

    const origin = req.headers.origin ?? env.appUrl;
    const loginUrl = `${origin}/login`;
    const emailSent = await sendMemberCredentialsEmail(data.email, {
      name: member.name,
      email: data.email,
      password: data.password,
      familyName: ctx.family.name,
      inviterName: ctx.user.name,
      loginUrl,
    });

    res.status(201).json({
      created: true,
      emailSent,
      email: data.email,
      password: data.password,
      loginUrl,
      member: {
        id: String(member._id),
        name: member.name,
        email: member.email,
        role: 'Member',
        joinedAt: member.createdAt,
        initials: initialsOf(member.name),
      },
      message: emailSent
        ? `${member.name} was added and their login details were emailed to ${data.email}`
        : `${member.name} was added, but their login email could not be sent. Share their details directly.`,
    });
  } catch (error) {
    handleError(res, error, 'Could not add that family member');
  }
});

familyRouter.post('/members/invite', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const myMembership = ctx.family.members.find((member) => String(member.user) === String(ctx.user._id));
    const isHead = String(ctx.family.owner) === String(ctx.user._id) || myMembership?.role === 'Owner';
    if (!isHead && myMembership?.role !== 'Admin') {
      return res.status(403).json({ error: 'Only the family head or an admin can invite family members' });
    }
    const { email } = z.object({ email: z.string().email('Enter a valid email') }).parse(req.body);
    const origin = req.headers.origin ?? env.appUrl;
    const link = `${origin}/signup?family=${ctx.family.inviteCode}`;
    const sent = await sendInviteEmail(email, {
      familyName: ctx.family.name,
      inviterName: ctx.user.name,
      inviteUrl: link,
      code: ctx.family.inviteCode,
    });
    res.json({
      sent,
      email,
      link,
      code: ctx.family.inviteCode,
      message: sent
        ? `Invite emailed to ${email}`
        : `Share this link with ${email} so they can join ${ctx.family.name}.`,
    });
  } catch (error) {
    handleError(res, error, 'Could not create that invite');
  }
});

familyRouter.get('/members/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const isMember = ctx.family.members.some((member) => String(member.user) === req.params.id);
    if (!isMember) return res.status(404).json({ error: 'That member was not found' });
    const user = await User.findById(req.params.id).select('name email createdAt');
    if (!user) return res.status(404).json({ error: 'That member was not found' });
    const memories = await Memory.countDocuments({ family: ctx.family._id, owner: user._id });
    res.json({
      member: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        initials: initialsOf(user.name),
        joinedAt: user.createdAt,
        memories,
      },
    });
  } catch (error) {
    handleError(res, error, 'Could not load that member');
  }
});

/* ---------------------------- question of day --------------------------- */

familyRouter.get('/question-of-day', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const offset = Number(req.query.offset ?? 0) || 0;
    const question = questionOfTheDay(String(ctx.family._id), offset);
    const answered = await Memory.findOne({ family: ctx.family._id, question: question.prompt });
    res.json({ ...question, answered: Boolean(answered) });
  } catch (error) {
    handleError(res, error, 'Could not load your question');
  }
});

/* ----------------------------- family roles ------------------------------ */

familyRouter.patch('/members/:id/role', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    if (String(ctx.family.owner) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the family head can change roles' });
    }
    const { role } = z.object({ role: z.enum(['Admin', 'Member']) }).parse(req.body ?? {});
    const member = ctx.family.members.find((item) => String(item.user) === String(req.params.id));
    if (!member) return res.status(404).json({ error: 'That person is not in this family' });
    if (String(member.user) === String(ctx.user._id)) {
      return res.status(400).json({ error: 'The family head role cannot be changed' });
    }
    member.role = role;
    await ctx.family.save();
    res.json({ members: await familyMembers(ctx.family) });
  } catch (error) {
    handleError(res, error, 'Could not update that role');
  }
});

familyRouter.delete('/members/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    if (String(ctx.family.owner) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the family head can remove members' });
    }
    const memberId = String(req.params.id);
    if (memberId === String(ctx.user._id)) return res.status(400).json({ error: 'The family head cannot be removed' });
    const member = ctx.family.members.find((item) => String(item.user) === memberId);
    if (!member) return res.status(404).json({ error: 'That person is not in this family' });
    ctx.family.members = ctx.family.members.filter((item) => String(item.user) !== memberId);
    const relations = new Map<string, string>(ctx.family.relations ?? []);
    relations.delete(memberId);
    ctx.family.relations = relations;
    await ctx.family.save();
    await User.updateOne({ _id: memberId }, { $set: { familyId: null } });
    res.json({ ok: true, members: await familyMembers(ctx.family) });
  } catch (error) {
    handleError(res, error, 'Could not remove that member');
  }
});

/* ------------------------------ family tree ------------------------------ */

async function buildTree(family: any) {
  const members = await familyMembers(family);
  const relations = Object.fromEntries(family.relations ?? new Map<string, string>());
  const [memoryCounts, voiceCounts] = await Promise.all([
    Memory.aggregate([{ $match: { family: family._id } }, { $group: { _id: '$owner', count: { $sum: 1 } } }]),
    VoiceNote.aggregate([{ $match: { family: family._id } }, { $group: { _id: '$owner', count: { $sum: 1 } } }]),
  ]);
  const memMap = new Map((memoryCounts as any[]).map((row) => [String(row._id), row.count]));
  const voiceMap = new Map((voiceCounts as any[]).map((row) => [String(row._id), row.count]));
  const ownerId = String(family.owner);
  const nodes = members.map((member) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    role: member.role,
    initials: member.initials,
    joinedAt: member.joinedAt,
    relation: relations[member.id] ?? (member.id === ownerId ? 'Head of family' : 'Family'),
    memories: memMap.get(member.id) ?? 0,
    voiceNotes: voiceMap.get(member.id) ?? 0,
    isOwner: member.id === ownerId,
  }));
  const edges = nodes
    .filter((node) => !node.isOwner)
    .map((node) => ({ from: ownerId, to: node.id, label: node.relation }));
  return { nodes, edges };
}

familyRouter.get('/tree', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    res.json(await buildTree(ctx.family));
  } catch (error) {
    handleError(res, error, 'Could not build your family tree');
  }
});

function gedcomEscape(value: string) {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

familyRouter.get('/tree/gedcom', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const tree = await buildTree(ctx.family);
    const lines: string[] = [
      '0 HEAD',
      '1 SOUR StoryBook',
      '1 GEDC',
      '2 VERS 5.5.1',
      '2 FORM LINEAGE-LINKED',
      `1 CHAR UTF-8`,
      ...tree.nodes.flatMap((node, index) => [
        `0 @I${index + 1}@ INDI`,
        `1 NAME ${gedcomEscape(node.name)}`,
        `1 NOTE ${gedcomEscape(node.relation)}${node.isOwner ? ' (family head)' : ''}`,
      ]),
      ...tree.nodes
        .filter((node) => !node.isOwner)
        .map((node, index) => {
          const ownerIndex = tree.nodes.findIndex((item) => item.isOwner) + 1;
          const nodeIndex = tree.nodes.findIndex((item) => item.id === node.id) + 1;
          const lines = [`0 @F${index + 1}@ FAM`, `1 HUSB @I${ownerIndex}@`];
          if (/partner|spouse|wife|husband/i.test(node.relation)) lines.push(`1 WIFE @I${nodeIndex}@`);
          else lines.push(`1 CHIL @I${nodeIndex}@`);
          return lines;
        })
        .flat(),
      '0 TRLR',
    ];
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${ctx.family.name.replace(/[^\w-]+/g, '-').slice(0, 40) || 'family'}-tree.ged"`);
    res.send(lines.join('\n'));
  } catch (error) {
    handleError(res, error, 'Could not export the family tree');
  }
});

familyRouter.post('/tree/gedcom', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    if (String(ctx.family.owner) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the family head can import a family tree' });
    }
    const { gedcom } = z.object({ gedcom: z.string().min(10, 'Paste a GEDCOM file').max(500_000) }).parse(req.body ?? {});
    const individuals = new Map<string, string>();
    const families: Array<{ husb?: string; wife?: string; children: string[] }> = [];
    let current: { type: string; id: string; famIndex: number } | null = null;
    for (const rawLine of gedcom.split(/\r?\n/)) {
      const match = /^\s*(\d+)\s+(@?[A-Za-z0-9_]+@?)\s*(.*)$/.exec(rawLine);
      if (!match) continue;
      const level = Number(match[1]);
      const tag = match[2].toUpperCase();
      const value = match[3].trim();
      if (level === 0 && tag === 'INDI') {
        current = { type: 'INDI', id: value.replace(/@/g, ''), famIndex: -1 };
      } else if (level === 0 && tag === 'FAM') {
        families.push({ children: [] });
        current = { type: 'FAM', id: value, famIndex: families.length - 1 };
      } else if (level === 0) {
        current = null;
      } else if (current?.type === 'INDI' && tag === 'NAME' && !individuals.has(current.id)) {
        individuals.set(current.id, value.replace(/\//g, ' ').replace(/\s+/g, ' ').trim());
      } else if (current?.type === 'FAM') {
        const fam = families[current.famIndex];
        const ref = value.replace(/@/g, '');
        if (tag === 'HUSB') fam.husb = ref;
        else if (tag === 'WIFE') fam.wife = ref;
        else if (tag === 'CHIL') fam.children.push(ref);
      }
    }
    const members = await familyMembers(ctx.family);
    const byName = new Map(members.map((member) => [member.name.toLowerCase(), member]));
    const findMember = (ref?: string) => {
      if (!ref) return null;
      const name = individuals.get(ref);
      if (!name) return null;
      const lower = name.toLowerCase();
      return (
        byName.get(lower) ??
        members.find((member) => {
          const memberLower = member.name.toLowerCase();
          return memberLower === lower || memberLower.split(/\s+/)[0] === lower.split(/\s+/)[0];
        }) ??
        null
      );
    };
    const relations = new Map<string, string>(ctx.family.relations ?? []);
    let matched = 0;
    for (const fam of families) {
      const partners = [findMember(fam.husb), findMember(fam.wife)].filter(Boolean) as { id: string; name: string }[];
      for (const partner of partners) {
        if (String(partner.id) !== String(ctx.family.owner)) {
          relations.set(partner.id, 'Partner');
          matched += 1;
        }
      }
      for (const childRef of fam.children) {
        const child = findMember(childRef);
        if (child && String(child.id) !== String(ctx.family.owner)) {
          relations.set(child.id, 'Child');
          matched += 1;
        }
      }
    }
    ctx.family.relations = relations;
    await ctx.family.save();
    res.json({ ok: true, matched, relations: Object.fromEntries(relations), note: 'Only people who already have StoryBook accounts can be linked automatically.' });
  } catch (error) {
    handleError(res, error, 'Could not import that GEDCOM file');
  }
});

familyRouter.get('/tree/pdf', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const tree = await buildTree(ctx.family);
    const buffer = renderTreePdf({
      title: `${ctx.family.name} — Family Tree`,
      familyName: ctx.family.name,
      generatedAt: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
      nodes: tree.nodes,
      edges: tree.edges,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${ctx.family.name.replace(/[^\w-]+/g, '-').slice(0, 40) || 'family'}-tree.pdf"`);
    res.send(buffer);
  } catch (error) {
    handleError(res, error, 'Could not export the family tree as a PDF');
  }
});

/* --------------------------- data export & account ------------------------ */

familyRouter.get('/export', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const familyId = ctx.family._id;
    const [members, memories, lovedOnes, albums, timelines, capsules, questions, voiceNotes, books, assets, stories] = await Promise.all([
      familyMembers(ctx.family),
      Memory.find(visibleMemoryQuery(familyId, ctx.user._id)).sort({ createdAt: 1 }),
      LovedOne.find({ family: familyId }),
      Album.find({ family: familyId }),
      Timeline.find({ family: familyId }),
      Capsule.find({ family: familyId, openAt: { $lte: new Date() } }),
      FamilyQuestion.find({ family: familyId }),
      VoiceNote.find({ family: familyId, $or: [{ visibility: 'family' }, { owner: ctx.user._id }] }),
      Book.find({ family: familyId }).select('-shareToken'),
      MediaAsset.find({ family: familyId }),
      PublicStory.find({ family: familyId }).select('title body category status publishedAt'),
    ]);

    const entries: ZipEntry[] = [];
    entries.push({
      name: 'archive.json',
      data: JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          family: { name: ctx.family.name, plan: ctx.family.plan, createdAt: ctx.family.createdAt },
          members,
          stats: {
            memories: memories.length,
            voiceNotes: voiceNotes.length,
            lovedOnes: lovedOnes.length,
            albums: albums.length,
            timelines: timelines.length,
            questions: questions.length,
            books: books.length,
          },
        },
        null,
        2,
      ),
    });
    entries.push({ name: 'memories.json', data: JSON.stringify(memories.map((memory) => memory.toObject()), null, 2) });
    entries.push({ name: 'voice-notes.json', data: JSON.stringify(voiceNotes.map((note) => note.toObject()), null, 2) });
    entries.push({ name: 'loved-ones.json', data: JSON.stringify(lovedOnes.map((item) => item.toObject()), null, 2) });
    entries.push({ name: 'albums.json', data: JSON.stringify(albums.map((item) => item.toObject()), null, 2) });
    entries.push({ name: 'timelines.json', data: JSON.stringify(timelines.map((item) => item.toObject()), null, 2) });
    entries.push({ name: 'capsules.json', data: JSON.stringify(capsules.map((item) => item.toObject()), null, 2) });
    entries.push({ name: 'questions.json', data: JSON.stringify(questions.map((item) => item.toObject()), null, 2) });
    entries.push({ name: 'books.json', data: JSON.stringify(books.map((item) => item.toObject()), null, 2) });
    entries.push({ name: 'published-stories.json', data: JSON.stringify(stories.map((item) => item.toObject()), null, 2) });
    for (const asset of assets) {
      const buffer = await readMediaBuffer(asset);
      if (!buffer) continue;
      entries.push({ name: `media/${String(asset._id)}.${asset.mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin'}`, data: buffer });
    }
    const zip = buildZip(entries);
    const safeName = ctx.family.name.replace(/[^\w-]+/g, '-').slice(0, 40) || 'family';
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="storybook-export-${safeName}.zip"`);
    res.send(zip);
  } catch (error) {
    handleError(res, error, 'Could not export your family archive');
  }
});

async function cascadeDeleteFamily(family: any) {
  const familyId = family._id;
  const [books, assets] = await Promise.all([
    Book.find({ family: familyId }).select('_id'),
    MediaAsset.find({ family: familyId }),
  ]);
  for (const book of books) await removeBookFiles(String(book._id));
  for (const asset of assets) await deleteMediaAsset(asset).catch(() => undefined);
  await Promise.all([
    Memory.deleteMany({ family: familyId }),
    LovedOne.deleteMany({ family: familyId }),
    Album.deleteMany({ family: familyId }),
    Timeline.deleteMany({ family: familyId }),
    Capsule.deleteMany({ family: familyId }),
    LibraryPhoto.deleteMany({ family: familyId }),
    FamilyQuestion.deleteMany({ family: familyId }),
    VoiceNote.deleteMany({ family: familyId }),
    Book.deleteMany({ family: familyId }),
    PublicStory.deleteMany({ family: familyId }),
    GuestInvite.deleteMany({ family: familyId }),
    GuestContribution.deleteMany({ family: familyId }),
    EventWall.deleteMany({ family: familyId }),
    Subscription.deleteMany({ family: familyId }),
    family.deleteOne(),
  ]);
}

familyRouter.delete('/account', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { password } = z.object({ password: z.string().min(1, 'Enter your password to confirm') }).parse(req.body ?? {});
    const ok = await bcrypt.compare(password, ctx.user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'That password is not correct' });
    const isOwner = String(ctx.family.owner) === String(ctx.user._id);
    const others = ctx.family.members.filter((member) => String(member.user) !== String(ctx.user._id));
    if (isOwner && others.length) {
      const nextUser = others[0].user;
      ctx.family.owner = nextUser;
      const nextMember = ctx.family.members.find((member) => String(member.user) === String(nextUser));
      if (nextMember) nextMember.role = 'Owner';
      await ctx.family.save();
    } else if (!others.length) {
      await cascadeDeleteFamily(ctx.family);
    }
    await Family.updateOne({ _id: ctx.family._id }, { $pull: { members: { user: ctx.user._id } } }).catch(() => undefined);
    await User.deleteOne({ _id: ctx.user._id });
    res.json({ ok: true, familyKept: others.length > 0 });
  } catch (error) {
    handleError(res, error, 'Could not delete your account');
  }
});

/* -------------------------- announcements & flags ------------------------ */

familyRouter.get('/announcements', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const now = new Date();
    const trial = getTrialStatus(ctx.user, ctx.family);
    const audiences = ['all', ctx.family.plan === 'premium' ? 'premium' : 'free'];
    if (!trial.isPremium && trial.daysLeft <= 2) audiences.push('trial_expiring');
    const items = await Announcement.find({
      active: true,
      audience: { $in: audiences },
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('title body tone');
    res.json({
      announcements: items.map((item) => ({ id: String(item._id), title: item.title, body: item.body, tone: item.tone })),
    });
  } catch (error) {
    handleError(res, error, 'Could not load announcements');
  }
});

familyRouter.get('/features', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { effectiveFlagsForFamily } = await import('../services/flags.js');
    res.json({ features: await effectiveFlagsForFamily(ctx.family) });
  } catch (error) {
    handleError(res, error, 'Could not load feature flags');
  }
});
