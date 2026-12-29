import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { Types } from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAdmin } from '../middleware/admin.js';
import { Family, makeInviteCode } from '../models/Family.js';
import { User } from '../models/User.js';
import { Memory } from '../models/Memory.js';
import { LovedOne } from '../models/LovedOne.js';
import { Album } from '../models/Album.js';
import { Timeline } from '../models/Timeline.js';
import { Capsule } from '../models/Capsule.js';
import { LibraryPhoto } from '../models/LibraryPhoto.js';
import { FamilyQuestion } from '../models/FamilyQuestion.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { Notification } from '../models/Notification.js';
import { Book } from '../models/Book.js';
import { PaymentOrder } from '../models/PaymentOrder.js';
import { AuditLog } from '../models/AuditLog.js';
import { removeBookFiles } from '../services/book-files.js';
import { serializeBook } from '../services/book-serialize.js';
import { generateBook } from './books.js';
import { adminAuditMiddleware, recordAudit } from '../services/audit.js';
import { redis } from '../config/redis.js';
import {
  MB,
  formatStorageAmount,
  getFamilyStorageMap,
  getLargestMedia,
  getPlatformStorageBytes,
  getUserStorageMap,
  planStorageLimitMb,
} from '../services/storage.js';

export const adminRouter = Router();

class AdminError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Choose a valid record');
const photosField = z.array(z.string().max(12_000_000)).max(30);
const albumPhoto = z.object({
  url: z.string().min(1, 'Every photo needs a URL'),
  caption: z.string().max(600).optional().default(''),
  date: z.string().max(80).optional().default(''),
});
const timelineEvent = z.object({
  title: z.string().trim().min(1, 'Every event needs a title').max(160),
  date: z.string().max(80).optional().default(''),
  place: z.string().max(160).optional().default(''),
  description: z.string().max(4000).optional().default(''),
  photo: z.string().max(12_000_000).optional().default(''),
});

const storageLimitMbField = z
  .number()
  .int('Storage limit must be a whole number of megabytes')
  .min(1, 'Storage limit must be at least 1 MB')
  .max(10_485_760, 'Storage limit is too large')
  .nullable();

const familyCreate = z.object({
  name: z.string().trim().min(2, 'Family name is too short').max(80),
  plan: z.enum(['free', 'premium']).default('free'),
  inviteCode: z.string().trim().max(24).optional(),
  ownerId: objectId,
  storageLimitMb: storageLimitMbField.optional(),
});
const familyUpdate = familyCreate.partial();

const familyRole = z.enum(['Owner', 'Admin', 'Member']);
const userCreate = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(80),
  email: z.string().trim().email('Enter a valid email').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
  familyId: objectId.nullable().optional(),
  familyRole: familyRole.optional(),
  onboardingCompleted: z.boolean().optional(),
  storageLimitMb: storageLimitMbField.optional(),
});
const userUpdate = z.object({
  name: userCreate.shape.name.optional(),
  email: userCreate.shape.email.optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200).optional(),
  familyId: objectId.nullable().optional(),
  familyRole: familyRole.optional(),
  onboardingCompleted: z.boolean().optional(),
  storageLimitMb: storageLimitMbField.optional(),
  suspended: z.boolean().optional(),
});

const memoryCreate = z.object({
  familyId: objectId,
  ownerId: objectId,
  title: z.string().trim().min(1, 'Add a title').max(120),
  body: z.string().trim().min(1, 'Add the memory text').max(5000),
  photos: photosField.optional().default([]),
  source: z.enum(['memory', 'question']).default('memory'),
  question: z.string().max(400).optional().default(''),
});
const memoryUpdate = memoryCreate.partial();

const lovedOneCreate = z.object({
  familyId: objectId,
  createdById: objectId,
  name: z.string().trim().min(1, 'Add a name').max(80),
  relationship: z.string().max(80).optional().default(''),
  birthDate: z.string().max(80).optional().default(''),
  deathDate: z.string().max(80).optional().default(''),
  photo: z.string().max(12_000_000).optional().default(''),
  earlyYears: z.string().max(8000).optional().default(''),
  importantMoments: z.string().max(8000).optional().default(''),
  specialMemories: z.string().max(8000).optional().default(''),
  whoTheyAre: z.string().max(8000).optional().default(''),
});
const lovedOneUpdate = lovedOneCreate.partial();

const albumCreate = z.object({
  familyId: objectId,
  createdById: objectId,
  title: z.string().trim().min(1, 'Add an album title').max(120),
  description: z.string().max(600).optional().default(''),
  cover: z.string().max(12_000_000).optional().default(''),
  photos: z.array(albumPhoto).optional().default([]),
});
const albumUpdate = albumCreate.partial();

const timelineCreate = z.object({
  familyId: objectId,
  createdById: objectId,
  title: z.string().trim().min(1, 'Add a timeline title').max(120),
  events: z.array(timelineEvent).optional().default([]),
});
const timelineUpdate = timelineCreate.partial();

const capsuleCreate = z.object({
  familyId: objectId,
  createdById: objectId,
  title: z.string().trim().min(1, 'Add a capsule title').max(120),
  letter: z.string().max(8000).optional().default(''),
  photos: photosField.optional().default([]),
  openAt: z.string().min(1, 'Choose the opening date'),
});
const capsuleUpdate = capsuleCreate.partial();

const libraryCreate = z.object({
  familyId: objectId,
  createdById: objectId,
  photo: z.string().min(1, 'Add a photo URL').max(12_000_000),
  caption: z.string().max(600).optional().default(''),
  folder: z.string().max(80).optional().default('Uncategorised'),
});
const libraryUpdate = libraryCreate.partial();

const questionCreate = z.object({
  familyId: objectId,
  createdById: objectId,
  prompt: z.string().trim().min(1, 'Add the question').max(400),
  chapter: z.string().max(80).optional().default('Growing Up'),
  askedTo: z.string().max(120).optional().default(''),
  answer: z.string().max(5000).optional().default(''),
  answeredByName: z.string().max(120).optional().default(''),
});
const questionUpdate = questionCreate.partial();

function toIso(value: unknown) {
  if (!value) return null;
  const date = new Date(value as string | number | Date);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function parseDate(value: string, label: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new AdminError(`${label} is not a valid date`);
  return date;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function searchFilter(q: string, fields: string[]) {
  if (!q) return {};
  const rx = new RegExp(escapeRegex(q), 'i');
  return { $or: fields.map((field) => ({ [field]: rx })) };
}

function familyQuery(req: Request) {
  const familyId = String(req.query.familyId ?? '');
  return Types.ObjectId.isValid(familyId) ? { family: new Types.ObjectId(familyId) } : {};
}

function queryText(req: Request) {
  return String(req.query.q ?? '').trim();
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function sendError(res: Response, error: unknown, fallback: string) {
  if (error instanceof AdminError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: error.issues[0]?.message ?? fallback });
    return;
  }
  const maybe = error as { code?: number; name?: string };
  if (maybe?.code === 11000) {
    res.status(409).json({ error: 'That value is already in use' });
    return;
  }
  if (maybe?.name === 'CastError') {
    res.status(400).json({ error: 'That record could not be found' });
    return;
  }
  console.error(error);
  res.status(500).json({ error: fallback });
}

async function loadMaps() {
  const [families, users] = await Promise.all([
    Family.find({}).select('name').lean(),
    User.find({}).select('name email').lean(),
  ]);
  return {
    familyName: new Map(families.map((family) => [String(family._id), family.name])),
    users: new Map(users.map((user) => [String(user._id), user])),
  };
}

type Maps = Awaited<ReturnType<typeof loadMaps>>;

function userName(maps: Maps, id: unknown) {
  return maps.users.get(String(id))?.name ?? 'Deleted user';
}

function familyName(maps: Maps, id: unknown) {
  return maps.familyName.get(String(id)) ?? 'Deleted family';
}

async function resolveFamilyUser(familyId: string, userId: string) {
  const [family, user] = await Promise.all([Family.findById(familyId), User.findById(userId)]);
  if (!family) throw new AdminError('Family not found');
  if (!user) throw new AdminError('User not found');
  if (!family.members.some((member) => String(member.user) === String(user._id))) {
    family.members.push({ user: user._id, role: 'Member', joinedAt: new Date() } as never);
    await family.save();
  }
  return { family, user };
}

function assignDefined(target: Record<string, unknown>, data: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    if (data[key] !== undefined) target[key] = data[key];
  }
}

async function uniqueInviteCode(requested?: string) {
  if (requested) {
    const code = requested.trim().toUpperCase();
    if (!code) throw new AdminError('Invite code cannot be empty');
    if (!/^[A-Z0-9-]{4,24}$/.test(code)) {
      throw new AdminError('Use 4–24 letters, numbers or dashes for the invite code');
    }
    if (await Family.exists({ inviteCode: code })) throw new AdminError('That invite code is already in use', 409);
    return code;
  }
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = makeInviteCode();
    if (!(await Family.exists({ inviteCode: code }))) return code;
  }
  throw new AdminError('Could not generate an invite code');
}

/* ------------------------------------------------------------------ */
/* Administrator session                                              */
/* ------------------------------------------------------------------ */

adminRouter.post('/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  if (!email || !password) {
    res.status(400).json({ error: 'Enter your administrator email and password' });
    return;
  }
  if (email !== env.adminEmail || !safeEqual(password, env.adminPassword)) {
    res.status(401).json({ error: 'Invalid administrator credentials' });
    return;
  }
  const token = jwt.sign(
    { role: 'admin', email: env.adminEmail, name: env.adminName },
    env.jwtSecret,
    { expiresIn: env.adminJwtExpiresIn as jwt.SignOptions['expiresIn'] },
  );
  void recordAudit(
    { email: env.adminEmail, name: env.adminName },
    { action: 'login', entityType: 'session', label: env.adminEmail, method: 'POST', path: '/login' },
  );
  res.json({ token, admin: { email: env.adminEmail, name: env.adminName } });
});

adminRouter.use(requireAdmin);
adminRouter.use(adminAuditMiddleware);

adminRouter.get('/me', (req, res) => {
  res.json({ admin: { email: req.adminEmail ?? env.adminEmail, name: req.adminName ?? env.adminName } });
});

adminRouter.post('/logout', (req, res) => {
  void recordAudit(
    { email: req.adminEmail, name: req.adminName },
    { action: 'logout', entityType: 'session', label: req.adminEmail ?? '', method: 'POST', path: '/logout' },
  );
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Overview                                                           */
/* ------------------------------------------------------------------ */

function monthBuckets() {
  const buckets: { label: string; start: Date; end: Date }[] = [];
  const anchor = new Date();
  anchor.setDate(1);
  anchor.setHours(0, 0, 0, 0);
  for (let offset = 5; offset >= 0; offset -= 1) {
    const start = new Date(anchor.getFullYear(), anchor.getMonth() - offset, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    buckets.push({ label: start.toLocaleString('en', { month: 'short' }), start, end });
  }
  return buckets;
}

function growthFor(
  rows: { _id: { y: number; m: number }; count: number }[],
  buckets: { label: string; start: Date }[],
) {
  const counts = new Map(rows.map((row) => [`${row._id.y}-${row._id.m}`, row.count]));
  return buckets.map((bucket) => counts.get(`${bucket.start.getFullYear()}-${bucket.start.getMonth() + 1}`) ?? 0);
}

adminRouter.get('/overview', async (_req, res) => {
  try {
    const buckets = monthBuckets();
    const since = buckets[0].start;
    const group = [
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, count: { $sum: 1 } } },
    ];

    const [
      users,
      families,
      memories,
      lovedOnes,
      albums,
      timelines,
      capsules,
      libraryPhotos,
      questions,
      answeredQuestions,
      freePlans,
      premiumPlans,
      userGrowth,
      familyGrowth,
      memoryGrowth,
      recentFamilies,
      recentUsers,
      recentMemories,
    ] = await Promise.all([
      User.countDocuments(),
      Family.countDocuments(),
      Memory.countDocuments(),
      LovedOne.countDocuments(),
      Album.countDocuments(),
      Timeline.countDocuments(),
      Capsule.countDocuments(),
      LibraryPhoto.countDocuments(),
      FamilyQuestion.countDocuments(),
      FamilyQuestion.countDocuments({ answer: { $ne: '' } }),
      Family.countDocuments({ plan: 'free' }),
      Family.countDocuments({ plan: 'premium' }),
      User.aggregate(group),
      Family.aggregate(group),
      Memory.aggregate(group),
      Family.find({}).sort({ createdAt: -1 }).limit(5).select('name plan owner members createdAt').lean(),
      User.find({}).sort({ createdAt: -1 }).limit(6).select('name email familyId createdAt').lean(),
      Memory.find({}).sort({ createdAt: -1 }).limit(6).select('title authorName family source createdAt').lean(),
    ]);

    const maps = await loadMaps();
    const storageUsedBytes = await getPlatformStorageBytes();
    const growth = buckets.map((bucket, index) => ({
      label: bucket.label,
      users: growthFor(userGrowth, buckets)[index],
      families: growthFor(familyGrowth, buckets)[index],
      memories: growthFor(memoryGrowth, buckets)[index],
    }));

    res.json({
      storage: { usedBytes: storageUsedBytes },
      counts: {
        users,
        families,
        memories,
        lovedOnes,
        albums,
        timelines,
        capsules,
        libraryPhotos,
        questions,
        answeredQuestions,
      },
      plans: { free: freePlans, premium: premiumPlans },
      growth,
      recentFamilies: recentFamilies.map((family: any) => ({
        id: String(family._id),
        name: family.name,
        plan: family.plan,
        ownerName: userName(maps, family.owner),
        memberCount: Array.isArray(family.members) ? family.members.length : 0,
        createdAt: toIso(family.createdAt),
      })),
      recentUsers: recentUsers.map((user: any) => ({
        id: String(user._id),
        name: user.name,
        email: user.email,
        familyName: user.familyId ? familyName(maps, user.familyId) : 'No family',
        createdAt: toIso(user.createdAt),
      })),
      recentMemories: recentMemories.map((memory: any) => ({
        id: String(memory._id),
        title: memory.title,
        authorName: memory.authorName || userName(maps, memory.owner) || 'Family member',
        familyName: familyName(maps, memory.family),
        source: memory.source,
        createdAt: toIso(memory.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load the admin overview');
  }
});

/* ------------------------------------------------------------------ */
/* Families                                                           */
/* ------------------------------------------------------------------ */

adminRouter.get('/families', async (req, res) => {
  try {
    const q = queryText(req);
    const filter = q ? searchFilter(q, ['name', 'inviteCode']) : {};
    const families = await Family.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const maps = await loadMaps();
    res.json({
      items: families.map((family: any) => ({
        id: String(family._id),
        name: family.name,
        plan: family.plan,
        storageLimitMb: family.storageLimitMb ?? null,
        inviteCode: family.inviteCode,
        ownerId: String(family.owner),
        ownerName: userName(maps, family.owner),
        memberCount: Array.isArray(family.members) ? family.members.length : 0,
        createdAt: toIso(family.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load families');
  }
});

adminRouter.post('/families', async (req, res) => {
  try {
    const data = familyCreate.parse(req.body);
    const owner = await User.findById(data.ownerId);
    if (!owner) throw new AdminError('Choose a valid owner');
    if (data.storageLimitMb != null) {
      const minimum = planStorageLimitMb(data.plan);
      if (data.storageLimitMb < minimum) {
        throw new AdminError(`Storage limit cannot be lower than the plan default (${formatStorageAmount(minimum)}).`);
      }
    }
    const inviteCode = await uniqueInviteCode(data.inviteCode);
    const family = await Family.create({
      name: data.name,
      plan: data.plan,
      storageLimitMb: data.storageLimitMb ?? null,
      inviteCode,
      owner: owner._id,
      members: [{ user: owner._id, role: 'Owner', joinedAt: new Date() }],
    });
    owner.familyId = family._id;
    await owner.save();
    res.status(201).json({ ok: true, id: String(family._id) });
  } catch (error) {
    sendError(res, error, 'Could not create the family');
  }
});

adminRouter.patch('/families/:id', async (req, res) => {
  try {
    const data = familyUpdate.parse(req.body);
    const family = await Family.findById(req.params.id);
    if (!family) throw new AdminError('Family not found', 404);

    if (data.inviteCode !== undefined && data.inviteCode.trim().toUpperCase() !== family.inviteCode) {
      family.inviteCode = await uniqueInviteCode(data.inviteCode);
    }
    if (data.name !== undefined) family.name = data.name;
    if (data.plan !== undefined) family.plan = data.plan;
    if (data.storageLimitMb !== undefined) {
      if (data.storageLimitMb !== null) {
        const minimum = planStorageLimitMb(family.plan);
        if (data.storageLimitMb < minimum) {
          throw new AdminError(
            `Storage limit cannot be lower than the plan default (${formatStorageAmount(minimum)}). Leave it empty to keep the plan default.`,
          );
        }
      }
      family.storageLimitMb = data.storageLimitMb;
    }

    if (data.ownerId !== undefined && String(family.owner) !== data.ownerId) {
      const owner = await User.findById(data.ownerId);
      if (!owner) throw new AdminError('Choose a valid owner');
      const previousOwner = family.members.find((member) => String(member.user) === String(family.owner));
      if (previousOwner) previousOwner.role = 'Admin';
      const nextMember = family.members.find((member) => String(member.user) === String(owner._id));
      if (nextMember) nextMember.role = 'Owner';
      else family.members.push({ user: owner._id, role: 'Owner', joinedAt: new Date() } as never);
      family.owner = owner._id;
      owner.familyId = family._id;
      await owner.save();
    }

    await family.save();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not update the family');
  }
});

adminRouter.delete('/families/:id', async (req, res) => {
  try {
    const family = await Family.findById(req.params.id);
    if (!family) throw new AdminError('Family not found', 404);
    const familyId = family._id;
    const books = await Book.find({ family: familyId }).select('_id').lean();
    await Promise.all([
      Memory.deleteMany({ family: familyId }),
      LovedOne.deleteMany({ family: familyId }),
      Album.deleteMany({ family: familyId }),
      Timeline.deleteMany({ family: familyId }),
      Capsule.deleteMany({ family: familyId }),
      LibraryPhoto.deleteMany({ family: familyId }),
      FamilyQuestion.deleteMany({ family: familyId }),
      ChatMessage.deleteMany({ family: familyId }),
      Notification.deleteMany({ family: familyId }),
      Book.deleteMany({ family: familyId }),
      ...books.map((book: any) => removeBookFiles(String(book._id))),
      User.updateMany({ familyId }, { $set: { familyId: null } }),
    ]);
    await Family.deleteOne({ _id: familyId });
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete the family');
  }
});

/* ------------------------------------------------------------------ */
/* Users                                                              */
/* ------------------------------------------------------------------ */

adminRouter.get('/users', async (req, res) => {
  try {
    const q = queryText(req);
    const filter = q ? searchFilter(q, ['name', 'email']) : {};
    const users = await User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).limit(500).lean();
    const userIds = users.map((user: any) => String(user._id));
    const familyIdSet = new Set<string>();
    for (const user of users as any[]) {
      if (user.familyId) familyIdSet.add(String(user.familyId));
    }
    const familyObjectIds = Array.from(familyIdSet)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
    const families: any[] = familyObjectIds.length
      ? await Family.find({ _id: { $in: familyObjectIds } }).select('name plan storageLimitMb members').lean()
      : [];

    type FamilyInfo = { name: string; plan: string; storageLimitMb: number | null; members: Map<string, string> };
    const familyById = new Map<string, FamilyInfo>(
      families.map((family: any) => [
        String(family._id),
        {
          name: family.name,
          plan: family.plan ?? 'free',
          storageLimitMb: family.storageLimitMb ?? null,
          members: new Map((family.members ?? []).map((member: any) => [String(member.user), member.role])),
        },
      ]),
    );

    const memberObjectIds = new Set<string>(userIds);
    for (const family of families) {
      for (const member of family.members ?? []) memberObjectIds.add(String(member.user));
    }
    const validMemberIds = Array.from(memberObjectIds)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));

    // Admin overrides for every member (not just the listed users) so a family's cap is accurate.
    const limitUsers: any[] = validMemberIds.length
      ? await User.find({ _id: { $in: validMemberIds }, storageLimitMb: { $ne: null } })
          .select('storageLimitMb')
          .lean()
      : [];
    const customLimitByUser = new Map<string, number>();
    for (const member of limitUsers) {
      const value = Number(member.storageLimitMb);
      if (Number.isFinite(value) && value > 0) customLimitByUser.set(String(member._id), value);
    }

    const familyLimitById = new Map<string, number>();
    for (const [familyId, info] of familyById) {
      let limit = planStorageLimitMb(info.plan);
      if (info.storageLimitMb != null && Number(info.storageLimitMb) > limit) limit = Number(info.storageLimitMb);
      for (const memberId of info.members.keys()) {
        const custom = customLimitByUser.get(memberId);
        if (custom != null && custom > limit) limit = custom;
      }
      familyLimitById.set(familyId, limit);
    }

    const familyIdsWithRecords = Array.from(familyIdSet)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
    const [userUsage, familyUsage] = await Promise.all([
      getUserStorageMap(validMemberIds.filter((id) => userIds.includes(String(id)))),
      getFamilyStorageMap(familyIdsWithRecords),
    ]);

    res.json({
      items: users.map((user: any) => {
        const id = String(user._id);
        const familyId = user.familyId ? String(user.familyId) : '';
        const info = familyId ? familyById.get(familyId) : undefined;
        const planLimitMb = planStorageLimitMb(info?.plan);
        const ownOverride = customLimitByUser.get(id) ?? null;
        const effectiveLimitMb = familyId
          ? familyLimitById.get(familyId) ?? planLimitMb
          : ownOverride ?? planLimitMb;
        const personalUsedBytes = userUsage.get(id) ?? 0;
        return {
          id,
          name: user.name,
          email: user.email,
          onboardingCompleted: Boolean(user.onboardingCompleted),
          suspended: Boolean(user.suspended),
          suspendedAt: toIso(user.suspendedAt),
          familyId,
          familyName: info?.name ?? 'No family',
          familyRole: familyId ? info?.members.get(id) ?? 'Member' : 'Member',
          storageLimitMb: ownOverride,
          planStorageLimitMb: planLimitMb,
          effectiveStorageLimitMb: effectiveLimitMb,
          storageUsedBytes: personalUsedBytes,
          familyStorageUsedBytes: familyId ? familyUsage.get(familyId) ?? 0 : personalUsedBytes,
          createdAt: toIso(user.createdAt),
        };
      }),
    });
  } catch (error) {
    sendError(res, error, 'Could not load users');
  }
});

adminRouter.post('/users', async (req, res) => {
  try {
    const data = userCreate.parse(req.body);
    const email = data.email.toLowerCase();
    if (await User.exists({ email })) throw new AdminError('Email already in use', 409);
    const passwordHash = await bcrypt.hash(data.password, 10);
    let family = null;
    if (data.familyId) {
      family = await Family.findById(data.familyId);
      if (!family) throw new AdminError('Choose a valid family');
    }
    if (data.storageLimitMb != null) {
      const minimum = planStorageLimitMb(family?.plan);
      if (data.storageLimitMb < minimum) {
        throw new AdminError(
          `Storage limit cannot be lower than the plan default (${formatStorageAmount(minimum)}). Leave it empty to keep the plan default.`,
        );
      }
    }
    const user = await User.create({
      name: data.name,
      email,
      passwordHash,
      onboardingCompleted: data.onboardingCompleted ?? false,
      familyId: family?._id ?? null,
      storageLimitMb: data.storageLimitMb ?? null,
    });
    if (family) {
      const role = data.familyRole ?? 'Member';
      if (role === 'Owner' && String(family.owner) !== String(user._id)) {
        const previousOwner = family.members.find((member) => String(member.user) === String(family.owner));
        if (previousOwner) previousOwner.role = 'Admin';
        family.owner = user._id;
      }
      family.members.push({ user: user._id, role, joinedAt: new Date() } as never);
      await family.save();
    }
    res.status(201).json({ ok: true, id: String(user._id) });
  } catch (error) {
    sendError(res, error, 'Could not create the user');
  }
});

adminRouter.patch('/users/:id', async (req, res) => {
  try {
    const data = userUpdate.parse(req.body);
    const user = await User.findById(req.params.id);
    if (!user) throw new AdminError('User not found', 404);

    if (data.email !== undefined) {
      const email = data.email.toLowerCase();
      if (email !== user.email) {
        if (await User.exists({ email, _id: { $ne: user._id } })) throw new AdminError('Email already in use', 409);
        user.email = email;
      }
    }
    if (data.name !== undefined) user.name = data.name;
    if (data.password) {
      user.passwordHash = await bcrypt.hash(data.password, 10);
      user.sessionVersion = Number(user.sessionVersion ?? 0) + 1;
    }
    if (data.onboardingCompleted !== undefined) user.onboardingCompleted = data.onboardingCompleted;
    if (data.suspended !== undefined) {
      const wasSuspended = Boolean(user.suspended);
      user.suspended = data.suspended;
      user.suspendedAt = data.suspended ? new Date() : null;
      if (data.suspended && !wasSuspended) {
        user.sessionVersion = Number(user.sessionVersion ?? 0) + 1;
      }
    }

    const nextFamilyId = data.familyId !== undefined
      ? data.familyId
      : user.familyId
        ? String(user.familyId)
        : null;
    const familyChanged = data.familyId !== undefined && String(user.familyId ?? '') !== String(data.familyId ?? '');

    if (familyChanged) {
      const ownsFamily = await Family.exists({ owner: user._id });
      if (ownsFamily) throw new AdminError('This user owns a family. Change the family owner before moving them.');
      if (user.familyId) {
        await Family.updateOne({ _id: user.familyId }, { $pull: { members: { user: user._id } } });
      }
      user.familyId = nextFamilyId ? new Types.ObjectId(nextFamilyId) : null;
    }

    if (data.storageLimitMb !== undefined) {
      if (data.storageLimitMb !== null) {
        const limitFamily = nextFamilyId ? await Family.findById(nextFamilyId).select('plan').lean() : null;
        const minimum = planStorageLimitMb(limitFamily?.plan);
        if (data.storageLimitMb < minimum) {
          throw new AdminError(
            `Storage limit cannot be lower than the plan default (${formatStorageAmount(minimum)}). Leave it empty to keep the plan default.`,
          );
        }
      }
      user.storageLimitMb = data.storageLimitMb;
    }

    if (nextFamilyId) {
      const family = await Family.findById(nextFamilyId);
      if (!family) throw new AdminError('Choose a valid family');
      const member = family.members.find((entry) => String(entry.user) === String(user._id));
      const role = data.familyRole ?? member?.role ?? 'Member';
      if (String(family.owner) === String(user._id) && role !== 'Owner') {
        throw new AdminError('This user owns the family. Transfer ownership from the Families page first.');
      }
      if (role === 'Owner' && String(family.owner) !== String(user._id)) {
        const previousOwner = family.members.find((entry) => String(entry.user) === String(family.owner));
        if (previousOwner) previousOwner.role = 'Admin';
        family.owner = user._id;
      }
      if (member) member.role = role;
      else family.members.push({ user: user._id, role, joinedAt: new Date() } as never);
      await family.save();
    }

    await user.save();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not update the user');
  }
});

adminRouter.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw new AdminError('User not found', 404);
    if (await Family.exists({ owner: user._id })) {
      throw new AdminError('This user owns a family. Delete the family or transfer ownership first.');
    }
    await Promise.all([
      Family.updateMany({}, { $pull: { members: { user: user._id } } }),
      User.deleteOne({ _id: user._id }),
    ]);
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete the user');
  }
});

/* ---------------------------- support tools ----------------------------- */

adminRouter.post('/users/:id/impersonate', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw new AdminError('User not found', 404);
    if (user.suspended) throw new AdminError('Reactivate this account before signing in as them.');
    const token = jwt.sign(
      {
        sub: user._id,
        email: user.email,
        sessionVersion: Number(user.sessionVersion ?? 0),
        impersonatedBy: req.adminEmail ?? env.adminEmail,
      },
      env.jwtSecret,
      { expiresIn: '2h' as jwt.SignOptions['expiresIn'] },
    );
    res.json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        onboardingComplete: user.onboardingCompleted === true,
      },
    });
  } catch (error) {
    sendError(res, error, 'Could not start a support session');
  }
});

adminRouter.post('/users/:id/force-logout', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw new AdminError('User not found', 404);
    user.sessionVersion = Number(user.sessionVersion ?? 0) + 1;
    await user.save();
    if (redis.status === 'ready') {
      await redis.del(`session:${String(user._id)}`).catch(() => undefined);
    }
    res.json({ ok: true, sessionVersion: user.sessionVersion });
  } catch (error) {
    sendError(res, error, 'Could not sign out that user');
  }
});

adminRouter.post('/users/:id/suspend', async (req, res) => {
  try {
    const { suspended } = z.object({ suspended: z.boolean() }).parse(req.body);
    const user = await User.findById(req.params.id);
    if (!user) throw new AdminError('User not found', 404);
    const wasSuspended = Boolean(user.suspended);
    user.suspended = suspended;
    user.suspendedAt = suspended ? new Date() : null;
    if (suspended && !wasSuspended) {
      user.sessionVersion = Number(user.sessionVersion ?? 0) + 1;
    }
    await user.save();
    if (suspended && redis.status === 'ready') {
      await redis.del(`session:${String(user._id)}`).catch(() => undefined);
    }
    res.json({ ok: true, suspended: user.suspended });
  } catch (error) {
    sendError(res, error, 'Could not update the account status');
  }
});

/* ------------------------------------------------------------------ */
/* Memories                                                           */
/* ------------------------------------------------------------------ */

adminRouter.get('/memories', async (req, res) => {
  try {
    const q = queryText(req);
    const filter: Record<string, unknown> = { ...familyQuery(req), ...searchFilter(q, ['title', 'body', 'authorName']) };
    const memories = await Memory.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const maps = await loadMaps();
    res.json({
      items: memories.map((memory: any) => ({
        id: String(memory._id),
        familyId: String(memory.family),
        familyName: familyName(maps, memory.family),
        ownerId: String(memory.owner),
        ownerName: userName(maps, memory.owner),
        authorName: memory.authorName || userName(maps, memory.owner),
        title: memory.title,
        body: memory.body,
        photos: memory.photos ?? [],
        source: memory.source,
        question: memory.question ?? '',
        heartCount: Array.isArray(memory.hearts) ? memory.hearts.length : 0,
        commentCount: Array.isArray(memory.comments) ? memory.comments.length : 0,
        createdAt: toIso(memory.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load memories');
  }
});

adminRouter.post('/memories', async (req, res) => {
  try {
    const data = memoryCreate.parse(req.body);
    const { user } = await resolveFamilyUser(data.familyId, data.ownerId);
    const memory = await Memory.create({
      family: data.familyId,
      owner: data.ownerId,
      authorName: user.name,
      title: data.title,
      body: data.body,
      photos: data.photos,
      source: data.source,
      question: data.question,
    });
    res.status(201).json({ ok: true, id: String(memory._id) });
  } catch (error) {
    sendError(res, error, 'Could not create the memory');
  }
});

adminRouter.patch('/memories/:id', async (req, res) => {
  try {
    const data = memoryUpdate.parse(req.body);
    const memory = await Memory.findById(req.params.id);
    if (!memory) throw new AdminError('Memory not found', 404);
    if (data.familyId || data.ownerId) {
      const { user } = await resolveFamilyUser(
        data.familyId ?? String(memory.family),
        data.ownerId ?? String(memory.owner),
      );
      memory.authorName = user.name;
    }
    assignDefined(memory as unknown as Record<string, unknown>, data as Record<string, unknown>, [
      'family', 'owner', 'title', 'body', 'photos', 'source', 'question',
    ]);
    if (data.familyId) memory.family = data.familyId as never;
    if (data.ownerId) memory.owner = data.ownerId as never;
    await memory.save();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not update the memory');
  }
});

adminRouter.delete('/memories/:id', async (req, res) => {
  try {
    const deleted = await Memory.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AdminError('Memory not found', 404);
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete the memory');
  }
});

/* ------------------------------------------------------------------ */
/* Loved ones                                                         */
/* ------------------------------------------------------------------ */

adminRouter.get('/loved-ones', async (req, res) => {
  try {
    const q = queryText(req);
    const filter: Record<string, unknown> = { ...familyQuery(req), ...searchFilter(q, ['name', 'relationship']) };
    const people = await LovedOne.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const maps = await loadMaps();
    res.json({
      items: people.map((person: any) => ({
        id: String(person._id),
        familyId: String(person.family),
        familyName: familyName(maps, person.family),
        createdById: String(person.createdBy),
        createdByName: userName(maps, person.createdBy),
        name: person.name,
        relationship: person.relationship,
        birthDate: person.birthDate,
        deathDate: person.deathDate,
        photo: person.photo,
        earlyYears: person.earlyYears,
        importantMoments: person.importantMoments,
        specialMemories: person.specialMemories,
        whoTheyAre: person.whoTheyAre,
        createdAt: toIso(person.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load loved ones');
  }
});

adminRouter.post('/loved-ones', async (req, res) => {
  try {
    const data = lovedOneCreate.parse(req.body);
    await resolveFamilyUser(data.familyId, data.createdById);
    const person = await LovedOne.create({ ...data, family: data.familyId, createdBy: data.createdById });
    res.status(201).json({ ok: true, id: String(person._id) });
  } catch (error) {
    sendError(res, error, 'Could not create the loved one');
  }
});

adminRouter.patch('/loved-ones/:id', async (req, res) => {
  try {
    const data = lovedOneUpdate.parse(req.body);
    const person = await LovedOne.findById(req.params.id);
    if (!person) throw new AdminError('Loved one not found', 404);
    if (data.familyId && data.createdById) await resolveFamilyUser(data.familyId, data.createdById);
    assignDefined(person as unknown as Record<string, unknown>, data as Record<string, unknown>, [
      'name', 'relationship', 'birthDate', 'deathDate', 'photo', 'earlyYears', 'importantMoments', 'specialMemories', 'whoTheyAre',
    ]);
    if (data.familyId) person.family = data.familyId as never;
    if (data.createdById) person.createdBy = data.createdById as never;
    await person.save();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not update the loved one');
  }
});

adminRouter.delete('/loved-ones/:id', async (req, res) => {
  try {
    const deleted = await LovedOne.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AdminError('Loved one not found', 404);
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete the loved one');
  }
});

/* ------------------------------------------------------------------ */
/* Albums                                                             */
/* ------------------------------------------------------------------ */

adminRouter.get('/albums', async (req, res) => {
  try {
    const q = queryText(req);
    const filter: Record<string, unknown> = { ...familyQuery(req), ...searchFilter(q, ['title', 'description']) };
    const albums = await Album.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const maps = await loadMaps();
    res.json({
      items: albums.map((album: any) => ({
        id: String(album._id),
        familyId: String(album.family),
        familyName: familyName(maps, album.family),
        createdById: String(album.createdBy),
        createdByName: userName(maps, album.createdBy),
        title: album.title,
        description: album.description,
        cover: album.cover,
        photos: album.photos ?? [],
        photoCount: Array.isArray(album.photos) ? album.photos.length : 0,
        createdAt: toIso(album.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load albums');
  }
});

adminRouter.post('/albums', async (req, res) => {
  try {
    const data = albumCreate.parse(req.body);
    await resolveFamilyUser(data.familyId, data.createdById);
    const photos = data.photos ?? [];
    const album = await Album.create({
      family: data.familyId,
      createdBy: data.createdById,
      title: data.title,
      description: data.description,
      cover: data.cover || photos[0]?.url || '',
      photos,
    });
    res.status(201).json({ ok: true, id: String(album._id) });
  } catch (error) {
    sendError(res, error, 'Could not create the album');
  }
});

adminRouter.patch('/albums/:id', async (req, res) => {
  try {
    const data = albumUpdate.parse(req.body);
    const album = await Album.findById(req.params.id);
    if (!album) throw new AdminError('Album not found', 404);
    if (data.familyId && data.createdById) await resolveFamilyUser(data.familyId, data.createdById);
    const nextPhotos = data.photos ?? album.photos;
    if (data.title !== undefined) album.title = data.title;
    if (data.description !== undefined) album.description = data.description;
    if (data.photos !== undefined) album.photos = data.photos as never;
    if (data.cover !== undefined) album.cover = data.cover || nextPhotos[0]?.url || '';
    else if (data.photos !== undefined) album.cover = nextPhotos[0]?.url || '';
    if (data.familyId) album.family = data.familyId as never;
    if (data.createdById) album.createdBy = data.createdById as never;
    await album.save();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not update the album');
  }
});

adminRouter.delete('/albums/:id', async (req, res) => {
  try {
    const deleted = await Album.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AdminError('Album not found', 404);
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete the album');
  }
});

/* ------------------------------------------------------------------ */
/* Timelines                                                          */
/* ------------------------------------------------------------------ */

adminRouter.get('/timelines', async (req, res) => {
  try {
    const q = queryText(req);
    const filter: Record<string, unknown> = { ...familyQuery(req), ...searchFilter(q, ['title', 'events.title']) };
    const timelines = await Timeline.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const maps = await loadMaps();
    res.json({
      items: timelines.map((timeline: any) => ({
        id: String(timeline._id),
        familyId: String(timeline.family),
        familyName: familyName(maps, timeline.family),
        createdById: String(timeline.createdBy),
        createdByName: userName(maps, timeline.createdBy),
        title: timeline.title,
        events: timeline.events ?? [],
        eventCount: Array.isArray(timeline.events) ? timeline.events.length : 0,
        createdAt: toIso(timeline.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load timelines');
  }
});

adminRouter.post('/timelines', async (req, res) => {
  try {
    const data = timelineCreate.parse(req.body);
    await resolveFamilyUser(data.familyId, data.createdById);
    const timeline = await Timeline.create({
      family: data.familyId,
      createdBy: data.createdById,
      title: data.title,
      events: data.events ?? [],
    });
    res.status(201).json({ ok: true, id: String(timeline._id) });
  } catch (error) {
    sendError(res, error, 'Could not create the timeline');
  }
});

adminRouter.patch('/timelines/:id', async (req, res) => {
  try {
    const data = timelineUpdate.parse(req.body);
    const timeline = await Timeline.findById(req.params.id);
    if (!timeline) throw new AdminError('Timeline not found', 404);
    if (data.familyId && data.createdById) await resolveFamilyUser(data.familyId, data.createdById);
    if (data.title !== undefined) timeline.title = data.title;
    if (data.events !== undefined) timeline.events = data.events as never;
    if (data.familyId) timeline.family = data.familyId as never;
    if (data.createdById) timeline.createdBy = data.createdById as never;
    await timeline.save();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not update the timeline');
  }
});

adminRouter.delete('/timelines/:id', async (req, res) => {
  try {
    const deleted = await Timeline.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AdminError('Timeline not found', 404);
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete the timeline');
  }
});

/* ------------------------------------------------------------------ */
/* Capsules                                                           */
/* ------------------------------------------------------------------ */

adminRouter.get('/capsules', async (req, res) => {
  try {
    const q = queryText(req);
    const filter: Record<string, unknown> = { ...familyQuery(req), ...searchFilter(q, ['title']) };
    const capsules = await Capsule.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const maps = await loadMaps();
    res.json({
      items: capsules.map((capsule: any) => ({
        id: String(capsule._id),
        familyId: String(capsule.family),
        familyName: familyName(maps, capsule.family),
        createdById: String(capsule.createdBy),
        createdByName: userName(maps, capsule.createdBy),
        title: capsule.title,
        letter: capsule.letter,
        photos: capsule.photos ?? [],
        photoCount: Array.isArray(capsule.photos) ? capsule.photos.length : 0,
        openAt: toIso(capsule.openAt),
        locked: new Date(capsule.openAt).getTime() > Date.now(),
        createdAt: toIso(capsule.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load capsules');
  }
});

adminRouter.post('/capsules', async (req, res) => {
  try {
    const data = capsuleCreate.parse(req.body);
    await resolveFamilyUser(data.familyId, data.createdById);
    const capsule = await Capsule.create({
      family: data.familyId,
      createdBy: data.createdById,
      title: data.title,
      letter: data.letter,
      photos: data.photos,
      openAt: parseDate(data.openAt, 'Opening date'),
    });
    res.status(201).json({ ok: true, id: String(capsule._id) });
  } catch (error) {
    sendError(res, error, 'Could not create the capsule');
  }
});

adminRouter.patch('/capsules/:id', async (req, res) => {
  try {
    const data = capsuleUpdate.parse(req.body);
    const capsule = await Capsule.findById(req.params.id);
    if (!capsule) throw new AdminError('Capsule not found', 404);
    if (data.familyId && data.createdById) await resolveFamilyUser(data.familyId, data.createdById);
    if (data.title !== undefined) capsule.title = data.title;
    if (data.letter !== undefined) capsule.letter = data.letter;
    if (data.photos !== undefined) capsule.photos = data.photos as never;
    if (data.openAt !== undefined) capsule.openAt = parseDate(data.openAt, 'Opening date');
    if (data.familyId) capsule.family = data.familyId as never;
    if (data.createdById) capsule.createdBy = data.createdById as never;
    await capsule.save();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not update the capsule');
  }
});

adminRouter.delete('/capsules/:id', async (req, res) => {
  try {
    const deleted = await Capsule.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AdminError('Capsule not found', 404);
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete the capsule');
  }
});

/* ------------------------------------------------------------------ */
/* Library                                                            */
/* ------------------------------------------------------------------ */

adminRouter.get('/library', async (req, res) => {
  try {
    const q = queryText(req);
    const filter: Record<string, unknown> = { ...familyQuery(req), ...searchFilter(q, ['caption', 'folder', 'photo']) };
    const photos = await LibraryPhoto.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const maps = await loadMaps();
    res.json({
      items: photos.map((photo: any) => ({
        id: String(photo._id),
        familyId: String(photo.family),
        familyName: familyName(maps, photo.family),
        createdById: String(photo.createdBy),
        createdByName: userName(maps, photo.createdBy),
        photo: photo.photo,
        caption: photo.caption,
        folder: photo.folder,
        createdAt: toIso(photo.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load the library');
  }
});

adminRouter.post('/library', async (req, res) => {
  try {
    const data = libraryCreate.parse(req.body);
    await resolveFamilyUser(data.familyId, data.createdById);
    const photo = await LibraryPhoto.create({
      family: data.familyId,
      createdBy: data.createdById,
      photo: data.photo,
      caption: data.caption,
      folder: data.folder,
    });
    res.status(201).json({ ok: true, id: String(photo._id) });
  } catch (error) {
    sendError(res, error, 'Could not add the photo');
  }
});

adminRouter.patch('/library/:id', async (req, res) => {
  try {
    const data = libraryUpdate.parse(req.body);
    const photo = await LibraryPhoto.findById(req.params.id);
    if (!photo) throw new AdminError('Photo not found', 404);
    if (data.familyId && data.createdById) await resolveFamilyUser(data.familyId, data.createdById);
    if (data.photo !== undefined) photo.photo = data.photo;
    if (data.caption !== undefined) photo.caption = data.caption;
    if (data.folder !== undefined) photo.folder = data.folder;
    if (data.familyId) photo.family = data.familyId as never;
    if (data.createdById) photo.createdBy = data.createdById as never;
    await photo.save();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not update the photo');
  }
});

adminRouter.delete('/library/:id', async (req, res) => {
  try {
    const deleted = await LibraryPhoto.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AdminError('Photo not found', 404);
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete the photo');
  }
});

/* ------------------------------------------------------------------ */
/* Questions                                                          */
/* ------------------------------------------------------------------ */

adminRouter.get('/questions', async (req, res) => {
  try {
    const q = queryText(req);
    const filter: Record<string, unknown> = { ...familyQuery(req), ...searchFilter(q, ['prompt', 'chapter', 'askedTo']) };
    const questions = await FamilyQuestion.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const maps = await loadMaps();
    res.json({
      items: questions.map((question: any) => ({
        id: String(question._id),
        familyId: String(question.family),
        familyName: familyName(maps, question.family),
        createdById: String(question.createdBy),
        createdByName: userName(maps, question.createdBy),
        prompt: question.prompt,
        chapter: question.chapter,
        askedTo: question.askedTo,
        answer: question.answer,
        answeredByName: question.answeredByName,
        answeredAt: toIso(question.answeredAt),
        answered: Boolean(question.answer),
        createdAt: toIso(question.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load questions');
  }
});

adminRouter.post('/questions', async (req, res) => {
  try {
    const data = questionCreate.parse(req.body);
    await resolveFamilyUser(data.familyId, data.createdById);
    const question = await FamilyQuestion.create({
      family: data.familyId,
      createdBy: data.createdById,
      prompt: data.prompt,
      chapter: data.chapter,
      askedTo: data.askedTo,
      answer: data.answer,
      answeredByName: data.answer ? data.answeredByName || req.adminName || 'Admin' : '',
      answeredAt: data.answer ? new Date() : null,
    });
    res.status(201).json({ ok: true, id: String(question._id) });
  } catch (error) {
    sendError(res, error, 'Could not create the question');
  }
});

adminRouter.patch('/questions/:id', async (req, res) => {
  try {
    const data = questionUpdate.parse(req.body);
    const question = await FamilyQuestion.findById(req.params.id);
    if (!question) throw new AdminError('Question not found', 404);
    if (data.familyId && data.createdById) await resolveFamilyUser(data.familyId, data.createdById);
    if (data.prompt !== undefined) question.prompt = data.prompt;
    if (data.chapter !== undefined) question.chapter = data.chapter;
    if (data.askedTo !== undefined) question.askedTo = data.askedTo;
    if (data.answeredByName !== undefined) question.answeredByName = data.answeredByName;
    if (data.answer !== undefined) {
      question.answer = data.answer;
      if (data.answer) {
        if (!question.answeredAt) question.answeredAt = new Date();
        if (!question.answeredByName) question.answeredByName = req.adminName || 'Admin';
      } else {
        question.answeredAt = null;
        question.answeredByName = '';
        question.answeredBy = null;
      }
    }
    if (data.familyId) question.family = data.familyId as never;
    if (data.createdById) question.createdBy = data.createdById as never;
    await question.save();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not update the question');
  }
});

adminRouter.delete('/questions/:id', async (req, res) => {
  try {
    const deleted = await FamilyQuestion.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AdminError('Question not found', 404);
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete the question');
  }
});

/* ------------------------------------------------------------------ */
/* Payments & revenue                                                 */
/* ------------------------------------------------------------------ */

adminRouter.get('/payments', async (req, res) => {
  try {
    const q = queryText(req);
    const status = String(req.query.status ?? '');
    const kind = String(req.query.kind ?? '');
    const filter: Record<string, unknown> = {};
    if (status === 'paid' || status === 'created') filter.status = status;
    if (kind === 'signup' || kind === 'upgrade') filter.kind = kind;

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const [matchingUsers, matchingFamilies] = await Promise.all([
        User.find({ $or: [{ name: rx }, { email: rx }] }).select('_id').lean(),
        Family.find({ name: rx }).select('_id').lean(),
      ]);
      const or: Record<string, unknown>[] = [
        { orderId: rx },
        { paymentId: rx },
        { 'pending.email': rx },
        { 'pending.name': rx },
      ];
      if (matchingUsers.length) or.push({ userId: { $in: matchingUsers.map((user: any) => user._id) } });
      if (matchingFamilies.length) or.push({ familyId: { $in: matchingFamilies.map((family: any) => family._id) } });
      filter.$or = or;
    }

    const [orders, allOrders] = await Promise.all([
      PaymentOrder.find(filter).sort({ createdAt: -1 }).limit(500).lean(),
      PaymentOrder.find({}).select('amount currency status kind paidAt createdAt').lean(),
    ]);

    const userIdSet = new Set<string>();
    const familyIdSet = new Set<string>();
    for (const order of orders as any[]) {
      if (order.userId) userIdSet.add(String(order.userId));
      if (order.familyId) familyIdSet.add(String(order.familyId));
    }
    const userIds = Array.from(userIdSet)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
    const familyIds = Array.from(familyIdSet)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
    const [users, families] = await Promise.all([
      userIds.length ? User.find({ _id: { $in: userIds } }).select('name email').lean() : Promise.resolve([]),
      familyIds.length ? Family.find({ _id: { $in: familyIds } }).select('name').lean() : Promise.resolve([]),
    ]);
    const userMap = new Map((users as any[]).map((user) => [String(user._id), user]));
    const familyMap = new Map((families as any[]).map((family) => [String(family._id), family]));

    const buckets = monthBuckets();
    const paidOrders = (allOrders as any[]).filter((order) => order.status === 'paid');
    let totalRevenue = 0;
    let thisMonthRevenue = 0;
    const currentBucket = buckets[buckets.length - 1];
    for (const order of paidOrders) {
      totalRevenue += Number(order.amount) || 0;
      const paidAt = new Date(order.paidAt ?? order.createdAt).getTime();
      if (currentBucket && paidAt >= currentBucket.start.getTime() && paidAt < currentBucket.end.getTime()) {
        thisMonthRevenue += Number(order.amount) || 0;
      }
    }
    const monthly = buckets.map((bucket) => {
      let revenue = 0;
      let count = 0;
      for (const order of paidOrders) {
        const paidAt = new Date(order.paidAt ?? order.createdAt).getTime();
        if (paidAt >= bucket.start.getTime() && paidAt < bucket.end.getTime()) {
          revenue += Number(order.amount) || 0;
          count += 1;
        }
      }
      return { label: bucket.label, revenue, count };
    });

    const signupCount = (allOrders as any[]).filter((order) => order.kind === 'signup').length;
    const upgradeCount = (allOrders as any[]).filter((order) => order.kind === 'upgrade').length;
    const pendingCount = (allOrders as any[]).filter((order) => order.status === 'created').length;
    const currency = (allOrders as any[])[0]?.currency ?? env.razorpayCurrency;

    res.json({
      summary: {
        currency,
        totalRevenue,
        thisMonthRevenue,
        paidCount: paidOrders.length,
        pendingCount,
        signupCount,
        upgradeCount,
      },
      monthly,
      items: orders.map((order: any) => {
        const user = order.userId ? userMap.get(String(order.userId)) : null;
        const family = order.familyId ? familyMap.get(String(order.familyId)) : null;
        return {
          id: String(order._id),
          orderId: order.orderId,
          kind: order.kind,
          status: order.status,
          amount: order.amount,
          currency: order.currency,
          paymentId: order.paymentId ?? null,
          userId: order.userId ? String(order.userId) : '',
          userName: (user as any)?.name ?? order.pending?.name ?? '',
          userEmail: (user as any)?.email ?? order.pending?.email ?? '',
          familyId: order.familyId ? String(order.familyId) : '',
          familyName: (family as any)?.name ?? '',
          createdAt: toIso(order.createdAt),
          paidAt: toIso(order.paidAt),
        };
      }),
    });
  } catch (error) {
    sendError(res, error, 'Could not load payments');
  }
});

/* ------------------------------------------------------------------ */
/* Memory books                                                       */
/* ------------------------------------------------------------------ */

adminRouter.get('/books', async (req, res) => {
  try {
    const q = queryText(req);
    const filter: Record<string, unknown> = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const matchingFamilies = await Family.find({ name: rx }).select('_id').lean();
      const or: Record<string, unknown>[] = [{ title: rx }, { subtitle: rx }];
      if (matchingFamilies.length) or.push({ family: { $in: matchingFamilies.map((family: any) => family._id) } });
      filter.$or = or;
    }
    const books = await Book.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const maps = await loadMaps();
    res.json({
      items: books.map((book: any) => ({
        ...serializeBook(book),
        familyId: String(book.family),
        familyName: familyName(maps, book.family),
        createdById: String(book.createdBy),
        createdByName: userName(maps, book.createdBy),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load memory books');
  }
});

adminRouter.post('/books/:id/rebuild', async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) throw new AdminError('Memory book not found', 404);
    const freshlyCompiling =
      book.status === 'compiling' && new Date(book.updatedAt).getTime() > Date.now() - 5 * 60 * 1000;
    if (freshlyCompiling) throw new AdminError('This book is already being written', 409);
    book.status = 'compiling';
    book.error = '';
    book.updatedAt = new Date();
    await book.save();
    res.json({ book: serializeBook(book) });
    void generateBook(String(book._id));
  } catch (error) {
    sendError(res, error, 'Could not rebuild that book');
  }
});

adminRouter.patch('/books/:id/share', async (req, res) => {
  try {
    const { shared } = z.object({ shared: z.boolean() }).parse(req.body);
    const book = await Book.findById(req.params.id);
    if (!book) throw new AdminError('Memory book not found', 404);
    if (shared && !book.shared) book.shareToken = crypto.randomBytes(24).toString('hex');
    book.shared = shared;
    book.updatedAt = new Date();
    await book.save();
    res.json({ book: serializeBook(book) });
  } catch (error) {
    sendError(res, error, 'Could not update sharing for that book');
  }
});

adminRouter.delete('/books/:id', async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) throw new AdminError('Memory book not found', 404);
    await removeBookFiles(String(book._id));
    await book.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Could not delete that memory book');
  }
});

/* ------------------------------------------------------------------ */
/* Storage analytics                                                  */
/* ------------------------------------------------------------------ */

adminRouter.get('/storage', async (req, res) => {
  try {
    const [families, users] = await Promise.all([
      Family.find({}).select('name plan storageLimitMb members createdAt').lean(),
      User.find({}).select('name email familyId storageLimitMb').lean(),
    ]);
    const familyObjectIds = (families as any[])
      .map((family) => family._id)
      .filter((id) => Types.ObjectId.isValid(String(id))) as Types.ObjectId[];
    const userObjectIds = (users as any[])
      .map((user) => user._id)
      .filter((id) => Types.ObjectId.isValid(String(id))) as Types.ObjectId[];

    const [familyUsage, userUsage, largestFiles] = await Promise.all([
      getFamilyStorageMap(familyObjectIds),
      getUserStorageMap(userObjectIds),
      getLargestMedia(10),
    ]);

    const familyNameMap = new Map<string, string>(
      (families as any[]).map((family) => [String(family._id), family.name]),
    );
    const userNameMap = new Map<string, string>(
      (users as any[]).map((user) => [String(user._id), user.name]),
    );

    const customLimitByUser = new Map<string, number>();
    const customLimitByFamily = new Map<string, number>();
    for (const user of users as any[]) {
      if (user.storageLimitMb == null) continue;
      const value = Number(user.storageLimitMb);
      if (!Number.isFinite(value) || value <= 0) continue;
      customLimitByUser.set(String(user._id), value);
      if (user.familyId) {
        const key = String(user.familyId);
        customLimitByFamily.set(key, Math.max(customLimitByFamily.get(key) ?? 0, value));
      }
    }

    const familyRows = (families as any[])
      .map((family) => {
        const id = String(family._id);
        const planLimitMb = planStorageLimitMb(family.plan);
        let effectiveLimitMb = planLimitMb;
        if (family.storageLimitMb != null && Number(family.storageLimitMb) > effectiveLimitMb) {
          effectiveLimitMb = Number(family.storageLimitMb);
        }
        for (const member of family.members ?? []) {
          const custom = customLimitByUser.get(String(member.user));
          if (custom != null && custom > effectiveLimitMb) effectiveLimitMb = custom;
        }
        const familyOverride = customLimitByFamily.get(id);
        if (familyOverride != null && familyOverride > effectiveLimitMb) effectiveLimitMb = familyOverride;

        const usedBytes = familyUsage.get(id) ?? 0;
        const limitBytes = effectiveLimitMb * MB;
        const percent = limitBytes > 0 ? Math.min(100, Math.round((usedBytes / limitBytes) * 1000) / 10) : 0;
        return {
          id,
          name: family.name,
          plan: family.plan,
          memberCount: Array.isArray(family.members) ? family.members.length : 0,
          usedBytes,
          limitMb: effectiveLimitMb,
          limitBytes,
          planLimitMb,
          planLimitBytes: planLimitMb * MB,
          customLimit: effectiveLimitMb > planLimitMb,
          percent,
          createdAt: toIso(family.createdAt),
        };
      })
      .sort((a, b) => b.usedBytes - a.usedBytes || a.name.localeCompare(b.name));

    const totalUsedBytes = familyRows.reduce((total, row) => total + row.usedBytes, 0);
    const totalLimitBytes = familyRows.reduce((total, row) => total + row.limitBytes, 0);
    const summary = {
      totalUsedBytes,
      totalLimitBytes,
      familyCount: familyRows.length,
      userCount: (users as any[]).length,
      raisedFamilies: familyRows.filter((row) => row.customLimit).length,
      nearLimitFamilies: familyRows.filter((row) => row.percent >= 80).length,
      customLimitUsers: customLimitByUser.size,
    };

    const topUsers = (users as any[])
      .map((user) => {
        const id = String(user._id);
        return {
          id,
          name: user.name,
          email: user.email,
          familyId: user.familyId ? String(user.familyId) : '',
          familyName: user.familyId ? familyNameMap.get(String(user.familyId)) ?? 'No family' : 'No family',
          usedBytes: userUsage.get(id) ?? 0,
          storageLimitMb: customLimitByUser.get(id) ?? null,
        };
      })
      .filter((user) => user.usedBytes > 0)
      .sort((a, b) => b.usedBytes - a.usedBytes)
      .slice(0, 8);

    res.json({
      summary,
      families: familyRows,
      topUsers,
      largestFiles: largestFiles.map((file) => ({
        ...file,
        familyName: file.familyId ? familyNameMap.get(file.familyId) ?? 'Deleted family' : 'No family',
        userName: file.userId ? userNameMap.get(file.userId) ?? 'Deleted user' : 'Deleted user',
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load storage analytics');
  }
});

/* ------------------------------------------------------------------ */
/* Audit log                                                          */
/* ------------------------------------------------------------------ */

adminRouter.get('/audit-log', async (req, res) => {
  try {
    const q = queryText(req);
    const filter: Record<string, unknown> = {};
    const entityType = String(req.query.entityType ?? '').trim();
    const action = String(req.query.action ?? '').trim();
    if (entityType) filter.entityType = entityType;
    if (action) filter.action = action;
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [
        { adminEmail: rx },
        { adminName: rx },
        { action: rx },
        { entityType: rx },
        { entityId: rx },
        { label: rx },
        { path: rx },
      ];
    }
    const entries = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(300).lean();
    res.json({
      items: entries.map((entry: any) => ({
        id: String(entry._id),
        adminEmail: entry.adminEmail,
        adminName: entry.adminName,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? '',
        label: entry.label ?? '',
        details: entry.details ?? {},
        method: entry.method ?? '',
        path: entry.path ?? '',
        statusCode: entry.statusCode ?? 200,
        createdAt: toIso(entry.createdAt),
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load the audit log');
  }
});
