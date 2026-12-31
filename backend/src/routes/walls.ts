import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireTrialAccess } from '../middleware/trial.js';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { EventWall } from '../models/EventWall.js';
import { GuestContribution } from '../models/GuestContribution.js';
import { Album } from '../models/Album.js';
import { ensureFamily } from './family-helpers.js';
import { serializeContribution } from './guest.js';
import { notifyFamily } from '../services/notifications.js';
import { emitToFamily } from '../services/realtime.js';
import { storeMedia } from '../services/media.js';
import { transcribeAudio } from '../services/ai.js';
import { qrDataUrl } from '../services/qr.js';
import { moderateImages, moderateText, rateLimit } from '../services/safety.js';
import { env } from '../config/env.js';
import { getGuestPolicy, textViolatesPolicy } from '../services/settings.js';
import { checkGuestSpam } from '../services/security.js';

function fail(res: Response, error: any, fallback: string) {
  const message = error?.issues?.[0]?.message ?? error?.message ?? fallback;
  const status = typeof error?.status === 'number' ? error.status : 400;
  res.status(status).json({ error: message });
}

function wallUrl(req: Request, token: string) {
  const origin = String(req.headers.origin ?? env.appUrl).replace(/\/$/, '');
  return `${origin}/wall/${token}`;
}

function serializeWall(wall: any, url: string, counts?: { pending: number; approved: number }) {
  return {
    id: String(wall._id),
    title: wall.title,
    occasion: wall.occasion,
    description: wall.description,
    date: wall.date,
    token: wall.token,
    url,
    active: Boolean(wall.active),
    moderation: Boolean(wall.moderation),
    expiresAt: wall.expiresAt,
    cover: wall.cover,
    createdAt: wall.createdAt,
    pendingCount: counts?.pending ?? 0,
    approvedCount: counts?.approved ?? 0,
  };
}

async function wallCounts(familyId: unknown, wallIds: any[]) {
  const rows = await GuestContribution.aggregate([
    { $match: { family: familyId, wall: { $in: wallIds } } },
    { $group: { _id: { wall: '$wall', status: '$status' }, count: { $sum: 1 } } },
  ]);
  const map = new Map<string, { pending: number; approved: number }>();
  for (const row of rows as any[]) {
    const key = String(row._id.wall);
    const entry = map.get(key) ?? { pending: 0, approved: 0 };
    if (row._id.status === 'pending') entry.pending += row.count;
    if (row._id.status === 'approved') entry.approved += row.count;
    map.set(key, entry);
  }
  return map;
}

async function familyContext(req: AuthedRequest) {
  if (!req.userId) return null;
  const user = await User.findById(req.userId);
  if (!user) return null;
  const family = await ensureFamily(user as any);
  const membership = family.members.find((member) => String(member.user) === String(user._id));
  const role = membership?.role ?? 'Member';
  const canManage = role === 'Owner' || role === 'Admin' || String(family.owner) === String(user._id);
  return { user, family, role, canManage };
}

export const wallsFamilyRouter = Router();
wallsFamilyRouter.use(requireAuth);
wallsFamilyRouter.use(requireTrialAccess);

wallsFamilyRouter.get('/', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const walls = await EventWall.find({ family: ctx.family._id }).sort({ createdAt: -1 }).limit(100);
    const counts = await wallCounts(ctx.family._id, walls.map((wall) => wall._id));
    res.json({
      walls: walls.map((wall) => serializeWall(wall, wallUrl(req, wall.token), counts.get(String(wall._id)))),
    });
  } catch (error) {
    fail(res, error, 'Could not load event walls');
  }
});

wallsFamilyRouter.post('/', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        title: z.string().trim().min(1, 'Give the event a name').max(120),
        occasion: z.string().trim().max(60).optional(),
        description: z.string().trim().max(600).optional(),
        date: z.string().max(40).optional(),
        moderation: z.boolean().optional(),
        expiresInDays: z.number().int().min(0).max(3650).optional(),
      })
      .parse(req.body ?? {});
    const wall = await EventWall.create({
      family: ctx.family._id,
      createdBy: ctx.user._id,
      title: data.title,
      occasion: data.occasion || 'celebration',
      description: data.description ?? '',
      date: data.date ?? '',
      token: crypto.randomBytes(16).toString('hex'),
      active: true,
      moderation: data.moderation ?? true,
      expiresAt: data.expiresInDays ? new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000) : null,
    });
    const url = wallUrl(req, wall.token);
    res.status(201).json({ wall: serializeWall(wall, url), url, qr: await qrDataUrl(url) });
  } catch (error) {
    fail(res, error, 'Could not create that event wall');
  }
});

wallsFamilyRouter.get('/:id/qr', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const wall = await EventWall.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!wall) return res.status(404).json({ error: 'That event wall was not found' });
    const url = wallUrl(req, wall.token);
    res.json({ url, qr: await qrDataUrl(url) });
  } catch (error) {
    fail(res, error, 'Could not make that QR code');
  }
});

wallsFamilyRouter.patch('/:id', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const wall = await EventWall.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!wall) return res.status(404).json({ error: 'That event wall was not found' });
    if (!ctx.canManage && String(wall.createdBy) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the person who created this wall can change it' });
    }
    const data = z
      .object({
        title: z.string().trim().min(1).max(120).optional(),
        description: z.string().trim().max(600).optional(),
        active: z.boolean().optional(),
        moderation: z.boolean().optional(),
        date: z.string().max(40).optional(),
      })
      .parse(req.body ?? {});
    Object.assign(wall, data);
    await wall.save();
    res.json({ wall: serializeWall(wall, wallUrl(req, wall.token)) });
  } catch (error) {
    fail(res, error, 'Could not update that wall');
  }
});

wallsFamilyRouter.delete('/:id', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const wall = await EventWall.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!wall) return res.status(404).json({ error: 'That event wall was not found' });
    if (!ctx.canManage && String(wall.createdBy) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the person who created this wall can delete it' });
    }
    await GuestContribution.deleteMany({ wall: wall._id });
    await wall.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    fail(res, error, 'Could not delete that wall');
  }
});

wallsFamilyRouter.get('/:id/contributions', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const wall = await EventWall.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!wall) return res.status(404).json({ error: 'That event wall was not found' });
    const status = String(req.query.status ?? 'all');
    const query: Record<string, unknown> = { wall: wall._id };
    if (['pending', 'approved', 'rejected'].includes(status)) query.status = status;
    const items = await GuestContribution.find(query).sort({ createdAt: -1 }).limit(300);
    res.json({ contributions: items.map(serializeContribution) });
  } catch (error) {
    fail(res, error, 'Could not load wall contributions');
  }
});

wallsFamilyRouter.post('/:id/contributions/:cid/:action', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const action = String(req.params.action);
    if (action !== 'approve' && action !== 'reject') {
      return res.status(400).json({ error: 'Unknown action' });
    }
    if (!ctx.canManage) return res.status(403).json({ error: 'Only the family head or an admin can review wall posts' });
    const wall = await EventWall.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!wall) return res.status(404).json({ error: 'That event wall was not found' });
    const contribution = await GuestContribution.findOne({ _id: req.params.cid as any, wall: wall._id });
    if (!contribution) return res.status(404).json({ error: 'That contribution was not found' });
    contribution.status = action === 'approve' ? 'approved' : 'rejected';
    contribution.reviewedBy = ctx.user._id;
    contribution.reviewedAt = new Date();
    await contribution.save();
    if (action === 'approve') {
      emitToFamily(String(ctx.family._id), 'wall:updated', { wallId: String(wall._id) });
    }
    res.json({ contribution: serializeContribution(contribution) });
  } catch (error) {
    fail(res, error, 'Could not review that contribution');
  }
});

/** Build a shared family album from every approved photo on the wall. */
wallsFamilyRouter.post('/:id/album', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const wall = await EventWall.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!wall) return res.status(404).json({ error: 'That event wall was not found' });
    const contributions = await GuestContribution.find({ wall: wall._id, status: 'approved' }).sort({ createdAt: 1 });
    const photos = contributions.flatMap((item) =>
      (item.photos ?? []).map((url) => ({
        url,
        caption: item.contributorName ? `From ${item.contributorName}` : '',
        date: wall.date || '',
      })),
    );
    if (!photos.length) return res.status(400).json({ error: 'Approve at least one photo first' });
    const album = await Album.create({
      family: ctx.family._id,
      createdBy: ctx.user._id,
      title: wall.title,
      description: wall.description || `Photos from ${wall.title}`,
      cover: photos[0].url,
      photos,
    });
    res.status(201).json({ albumId: String(album._id), photoCount: photos.length });
  } catch (error) {
    fail(res, error, 'Could not build an album from this wall');
  }
});

/* --------------------------------- public --------------------------------- */

export const wallsPublicRouter = Router();

async function resolveWall(token: string) {
  if (!/^[a-f0-9]{16,80}$/i.test(token)) return { error: 'That event link is not valid', status: 404 as const };
  const wall = await EventWall.findOne({ token });
  if (!wall) return { error: 'That event wall was not found', status: 404 as const };
  if (!wall.active) return { error: 'This event wall is closed', status: 410 as const };
  if (wall.expiresAt && new Date(wall.expiresAt).getTime() < Date.now()) {
    return { error: 'This event wall has ended', status: 410 as const };
  }
  const family = await Family.findById(wall.family);
  if (!family) return { error: 'That family could not be found', status: 404 as const };
  return { wall, family };
}

wallsPublicRouter.get('/:token', async (req, res) => {
  try {
    const resolved = await resolveWall(String(req.params.token));
    if ('error' in resolved) return res.status(resolved.status ?? 400).json({ error: resolved.error });
    const { wall, family } = resolved;
    const approved = await GuestContribution.find({ wall: wall._id, status: 'approved' }).sort({ createdAt: -1 }).limit(200);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      wall: {
        title: wall.title,
        occasion: wall.occasion,
        description: wall.description,
        date: wall.date,
        familyName: family.name,
        moderation: wall.moderation,
        cover: wall.cover,
      },
      contributions: approved.map(serializeContribution),
      aiEnabled: Boolean(env.openaiApiKey || env.geminiApiKey),
    });
  } catch {
    res.status(500).json({ error: 'Could not open that event wall' });
  }
});

wallsPublicRouter.post('/:token/transcribe', async (req, res) => {
  try {
    const ip = String(req.ip ?? 'guest');
    if (!rateLimit(`wall-transcribe:${ip}`, 20, 10 * 60 * 1000)) {
      void checkGuestSpam('wall', ip);
      return res.status(429).json({ error: 'Too many recordings in a short time. Please wait a minute and try again.' });
    }
    const resolved = await resolveWall(String(req.params.token));
    if ('error' in resolved) return res.status(resolved.status ?? 400).json({ error: resolved.error });
    if (!env.openaiApiKey && !env.geminiApiKey) {
      return res.status(503).json({ error: 'Voice transcription is not configured yet. You can still post your recording.' });
    }
    const data = z
      .object({ audio: z.string().min(32).max(40_000_000), mimeType: z.string().max(80).optional() })
      .parse(req.body ?? {});
    const result = await transcribeAudio({ audio: data.audio, mimeType: data.mimeType });
    res.json({ transcript: result.text, provider: result.provider });
  } catch (error) {
    fail(res, error, 'Could not transcribe that recording');
  }
});

wallsPublicRouter.post('/:token/contributions', async (req, res) => {
  try {
    const ip = String(req.ip ?? 'guest');
    if (!rateLimit(`wall-submit:${ip}`, 20, 10 * 60 * 1000)) {
      void checkGuestSpam('wall', ip);
      return res.status(429).json({ error: 'Too many posts in a short time. Please wait a few minutes.' });
    }
    const resolved = await resolveWall(String(req.params.token));
    if ('error' in resolved) return res.status(resolved.status ?? 400).json({ error: resolved.error });
    const { wall, family } = resolved;

    const data = z
      .object({
        kind: z.enum(['voice', 'photo', 'text']),
        contributorName: z.string().trim().max(80).optional(),
        body: z.string().trim().max(5000).optional(),
        photos: z.array(z.string().min(16)).max(6).optional(),
        audio: z.string().min(16).max(40_000_000).optional(),
        audioMime: z.string().max(80).optional(),
        durationSec: z.number().nonnegative().max(3600).optional(),
        transcript: z.string().max(12000).optional(),
      })
      .parse(req.body ?? {});

    if (data.kind === 'voice' && !data.audio) return res.status(400).json({ error: 'Record a voice wish first' });
    if (data.kind === 'photo' && !(data.photos ?? []).length) return res.status(400).json({ error: 'Choose at least one photo' });
    if (data.kind === 'text' && !data.body) return res.status(400).json({ error: 'Write a few words first' });

    const policy = await getGuestPolicy();
    if ((data.photos ?? []).length > policy.maxPhotosPerSubmission) {
      return res.status(400).json({ error: `You can share up to ${policy.maxPhotosPerSubmission} photos at a time.` });
    }
    if ((data.durationSec ?? 0) > policy.maxAudioSeconds) {
      return res.status(400).json({ error: `Voice wishes can be up to ${Math.round(policy.maxAudioSeconds / 60)} minute(s) long.` });
    }
    const violation = textViolatesPolicy(`${data.body ?? ''}\n${data.transcript ?? ''}`, policy);
    if (violation) return res.status(400).json({ error: violation });
    const textModeration = await moderateText(`${data.body ?? ''}\n${data.transcript ?? ''}`);
    if (!textModeration.ok) return res.status(422).json({ error: textModeration.reason || 'This message could not be accepted.' });
    const imageModeration = await moderateImages(data.photos ?? []);
    if (!imageModeration.ok) return res.status(422).json({ error: imageModeration.reason || 'One of these photos could not be accepted.' });

    const contributorName = data.contributorName?.trim() || 'A guest';
    const photoUrls: string[] = [];
    for (const photo of data.photos ?? []) {
      const stored = await storeMedia({
        familyId: String(wall.family),
        userId: null,
        family,
        dataUrl: photo,
        kind: 'image',
        filename: `wall-photo-${contributorName}`,
        enforceQuota: true,
      });
      photoUrls.push(stored.url);
    }

    let audioUrl = '';
    let audioMime = data.audioMime ?? '';
    if (data.kind === 'voice' && data.audio) {
      const stored = await storeMedia({
        familyId: String(wall.family),
        userId: null,
        family,
        dataUrl: data.audio,
        kind: 'audio',
        filename: `wall-voice-${contributorName}`,
        durationSec: data.durationSec ?? 0,
        enforceQuota: true,
      });
      audioUrl = stored.url;
      audioMime = stored.asset.mimeType || audioMime || 'audio/webm';
    }

    const status = wall.moderation && policy.requireApproval ? 'pending' : 'approved';
    const contribution = await GuestContribution.create({
      family: wall.family,
      invite: null,
      wall: wall._id,
      kind: data.kind,
      contributorName,
      relationship: '',
      body: data.body ?? '',
      photos: photoUrls,
      audio: audioUrl,
      audioMime,
      durationSec: data.durationSec ?? 0,
      transcript: data.transcript ?? '',
      status,
    });

    const hosts = await User.find({ familyId: wall.family }).select('_id');
    void hosts;
    await notifyFamily(family, {
      actorName: contributorName,
      type: 'wall',
      title: `${contributorName} posted on ${wall.title}`,
      body: data.kind === 'voice' ? 'A voice wish' : data.kind === 'photo' ? 'New photos' : (data.body ?? '').slice(0, 120),
      link: '/dashboard/events',
    }).catch(() => undefined);
    if (status === 'approved') {
      emitToFamily(String(wall.family), 'wall:updated', { wallId: String(wall._id) });
    }

    res.status(201).json({
      ok: true,
      pending: status === 'pending',
      contribution: serializeContribution(contribution),
      message: status === 'pending' ? 'Thank you! Your post will appear once the family approves it.' : 'Thank you! Your post is now on the wall.',
    });
  } catch (error) {
    fail(res, error, 'Could not post that');
  }
});
