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

export const familyRouter = Router();
familyRouter.use(requireAuth);
familyRouter.use(requireTrialAccess);
familyRouter.use('/books', booksRouter);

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

function serializeMemory(memory: any, userId: string) {
  return {
    id: String(memory._id),
    title: memory.title,
    body: memory.body,
    photos: memory.photos ?? [],
    source: memory.source ?? 'memory',
    question: memory.question ?? '',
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
  };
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

familyRouter.get('/overview', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { user, family } = ctx;
    const userId = String(user._id);

    const [members, memories, lovedOnes, albums, photos, capsules, answered, storageUsedBytes, storageLimitMb] = await Promise.all([
      familyMembers(family),
      Memory.find({ family: family._id }).sort({ createdAt: -1 }).limit(24),
      LovedOne.countDocuments({ family: family._id }),
      Album.countDocuments({ family: family._id }),
      LibraryPhoto.countDocuments({ family: family._id }),
      Capsule.countDocuments({ family: family._id }),
      FamilyQuestion.countDocuments({ family: family._id, answer: { $ne: '' } }),
      getFamilyStorageBytes(family._id),
      getFamilyStorageLimitMb(family),
    ]);

    const today = questionOfTheDay(String(family._id));
    const answeredToday = await Memory.findOne({
      family: family._id,
      question: today.prompt,
    });

    const myRole = family.members.find((member) => String(member.user) === userId)?.role ?? 'Member';
    const planLimitMb = planStorageLimitMb(family.plan);

    res.json({
      family: {
        id: String(family._id),
        name: family.name,
        plan: family.plan,
        inviteCode: family.inviteCode,
        role: myRole,
        createdAt: family.createdAt,
      },
      me: { id: userId, name: user.name, email: user.email, initials: initialsOf(user.name) },
      members,
      relations: Object.fromEntries(family.relations ?? new Map<string, string>()),
      stats: {
        memories: await Memory.countDocuments({ family: family._id }),
        lovedOnes,
        albums,
        photos,
        capsules,
        answers: answered,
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
      latest: memories.map((memory) => serializeMemory(memory, userId)),
      trial: getTrialStatus(user, family),
    });
  } catch (error) {
    handleError(res, error, 'Could not load your family');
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

familyRouter.get('/memories', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const filter = String(req.query.filter ?? 'all');
    const query: Record<string, unknown> = { family: ctx.family._id };
    if (filter === 'mine') query.owner = ctx.user._id;
    if (filter === 'questions') query.source = 'question';

    const memories = await Memory.find(query).sort({ createdAt: -1 }).limit(200);
    res.json({ memories: memories.map((memory) => serializeMemory(memory, String(ctx.user._id))) });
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
    });
    await notifyFamily(ctx.family, {
      excludeUserId: String(ctx.user._id),
      actor: ctx.user._id,
      actorName: ctx.user.name,
      type: 'memory',
      title: `${ctx.user.name} added a memory`,
      body: data.title,
      link: '/dashboard/memories',
    });
    res.status(201).json({ memory: serializeMemory(memory, String(ctx.user._id)) });
  } catch (error) {
    handleError(res, error, 'Could not save your memory');
  }
});

familyRouter.post('/memories/:id/heart', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const memory = await Memory.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!memory) return res.status(404).json({ error: 'That memory was not found' });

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
    res.json({ memory: serializeMemory(memory, String(ctx.user._id)) });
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
    memory.comments.push({ user: ctx.user._id, name: ctx.user.name, body, createdAt: new Date() });
    await memory.save();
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
    res.json({ memory: serializeMemory(memory, String(ctx.user._id)) });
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
    res.json({ memory: serializeMemory(memory, String(ctx.user._id)) });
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
    res.json({ memory: serializeMemory(memory, String(ctx.user._id)) });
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
    await memory.deleteOne();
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

    const [memories, lovedOnes, albums, timelines, capsules, photos] = await Promise.all([
      Memory.find({ family: ctx.family._id, $or: [{ title: rx }, { body: rx }] }).limit(6),
      LovedOne.find({ family: ctx.family._id, $or: [{ name: rx }, { relationship: rx }] }).limit(6),
      Album.find({ family: ctx.family._id, $or: [{ title: rx }, { description: rx }] }).limit(6),
      Timeline.find({ family: ctx.family._id, $or: [{ title: rx }, { 'events.title': rx }] }).limit(6),
      Capsule.find({ family: ctx.family._id, title: rx }).limit(6),
      LibraryPhoto.find({ family: ctx.family._id, $or: [{ caption: rx }, { folder: rx }] }).limit(6),
    ]);

    const results = [
      ...memories.map((memory) => ({ type: 'Memory', title: memory.title, subtitle: memory.body.slice(0, 90), photo: memory.photos[0] ?? '', href: '/dashboard/our-family' })),
      ...lovedOnes.map((entry) => ({ type: 'Loved one', title: entry.name, subtitle: entry.relationship, photo: entry.photo, href: '/dashboard/loved-ones' })),
      ...albums.map((album) => ({ type: 'Album', title: album.title, subtitle: album.description, photo: album.cover, href: '/dashboard/photos' })),
      ...timelines.map((timeline) => ({ type: 'Timeline', title: timeline.title, subtitle: `${timeline.events.length} moments`, photo: '', href: '/dashboard/timeline' })),
      ...capsules.map((capsule) => ({ type: 'Capsule', title: capsule.title, subtitle: `Opens ${new Date(capsule.openAt).toLocaleDateString()}`, photo: '', href: '/dashboard/capsules' })),
      ...photos.map((photo) => ({ type: 'Library', title: photo.caption || photo.folder, subtitle: photo.folder, photo: photo.photo, href: '/dashboard/photos' })),
    ];

    res.json({ results: results.slice(0, 24) });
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
