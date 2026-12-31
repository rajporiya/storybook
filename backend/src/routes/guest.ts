import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { Types } from 'mongoose';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireTrialAccess } from '../middleware/trial.js';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { Memory } from '../models/Memory.js';
import { VoiceNote } from '../models/VoiceNote.js';
import { GuestInvite } from '../models/GuestInvite.js';
import { GuestContribution } from '../models/GuestContribution.js';
import { ensureFamily, familyMembers } from './family-helpers.js';
import { notifyFamily } from '../services/notifications.js';
import { emitToFamily } from '../services/realtime.js';
import { storeMedia } from '../services/media.js';
import { transcribeAudio } from '../services/ai.js';
import { qrDataUrl } from '../services/qr.js';
import { moderateImages, moderateText, rateLimit } from '../services/safety.js';
import { queueIndex } from '../services/archive.js';
import { env } from '../config/env.js';
import { getGuestPolicy, textViolatesPolicy } from '../services/settings.js';
import { checkGuestSpam } from '../services/security.js';

/* ============================ family-side router =========================== */

export const guestFamilyRouter = Router();
guestFamilyRouter.use(requireAuth);
guestFamilyRouter.use(requireTrialAccess);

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

function fail(res: Response, error: any, fallback: string) {
  const message = error?.issues?.[0]?.message ?? error?.message ?? fallback;
  const status = typeof error?.status === 'number' ? error.status : 400;
  res.status(status).json({ error: message });
}

function inviteUrl(req: Request, token: string) {
  const origin = String(req.headers.origin ?? env.appUrl).replace(/\/$/, '');
  return `${origin}/guest/${token}`;
}

function serializeInvite(invite: any, contributionCounts?: { pending?: number; approved?: number }) {
  return {
    id: String(invite._id),
    token: invite.token,
    label: invite.label,
    relationship: invite.relationship,
    prompt: invite.prompt,
    message: invite.message,
    allowedKinds: invite.allowedKinds,
    expiresAt: invite.expiresAt,
    maxUses: invite.maxUses,
    uses: invite.uses,
    revoked: invite.revoked,
    createdByName: invite.createdByName,
    createdAt: invite.createdAt,
    pendingCount: contributionCounts?.pending ?? 0,
    approvedCount: contributionCounts?.approved ?? 0,
  };
}

export function serializeContribution(item: any) {
  return {
    id: String(item._id),
    kind: item.kind,
    contributorName: item.contributorName,
    relationship: item.relationship,
    body: item.body,
    photos: item.photos ?? [],
    audio: item.audio ?? '',
    audioMime: item.audioMime ?? '',
    durationSec: item.durationSec ?? 0,
    transcript: item.transcript ?? '',
    status: item.status,
    memoryId: item.memoryId ? String(item.memoryId) : null,
    createdAt: item.createdAt,
  };
}

guestFamilyRouter.get('/', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const invites = await GuestInvite.find({ family: ctx.family._id }).sort({ createdAt: -1 }).limit(100);
    const counts = await GuestContribution.aggregate([
      { $match: { family: ctx.family._id, invite: { $ne: null } } },
      { $group: { _id: { invite: '$invite', status: '$status' }, count: { $sum: 1 } } },
    ]);
    const byInvite = new Map<string, { pending: number; approved: number }>();
    for (const row of counts as any[]) {
      const key = String(row._id.invite);
      const entry = byInvite.get(key) ?? { pending: 0, approved: 0 };
      if (row._id.status === 'pending') entry.pending += row.count;
      if (row._id.status === 'approved') entry.approved += row.count;
      byInvite.set(key, entry);
    }
    res.json({
      invites: invites.map((invite) => ({
        ...serializeInvite(invite, byInvite.get(String(invite._id))),
        url: inviteUrl(req, invite.token),
      })),
    });
  } catch (error) {
    fail(res, error, 'Could not load guest links');
  }
});

guestFamilyRouter.post('/', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    if (!ctx.canManage) {
      return res.status(403).json({ error: 'Only the family head or an admin can create guest links' });
    }
    const data = z
      .object({
        label: z.string().trim().max(80).optional(),
        relationship: z.string().trim().max(80).optional(),
        prompt: z.string().trim().max(400).optional(),
        message: z.string().trim().max(600).optional(),
        allowedKinds: z.array(z.enum(['voice', 'photo', 'text'])).min(1).optional(),
        expiresInDays: z.number().int().min(0).max(365).optional(),
        maxUses: z.number().int().min(0).max(1000).optional(),
      })
      .parse(req.body ?? {});

    const invite = await GuestInvite.create({
      family: ctx.family._id,
      createdBy: ctx.user._id,
      createdByName: ctx.user.name,
      token: crypto.randomBytes(18).toString('hex'),
      label: data.label ?? '',
      relationship: data.relationship ?? '',
      prompt: data.prompt ?? '',
      message: data.message ?? '',
      allowedKinds: data.allowedKinds ?? ['voice', 'text', 'photo'],
      expiresAt: data.expiresInDays ? new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000) : null,
      maxUses: data.maxUses ?? 0,
      uses: 0,
      revoked: false,
    });
    const url = inviteUrl(req, invite.token);
    const qr = await qrDataUrl(url);
    res.status(201).json({ invite: { ...serializeInvite(invite), url }, url, qr });
  } catch (error) {
    fail(res, error, 'Could not create that guest link');
  }
});

guestFamilyRouter.get('/:id/qr', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const invite = await GuestInvite.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!invite) return res.status(404).json({ error: 'That guest link was not found' });
    const url = inviteUrl(req, invite.token);
    res.json({ url, qr: await qrDataUrl(url) });
  } catch (error) {
    fail(res, error, 'Could not make that QR code');
  }
});

guestFamilyRouter.delete('/:id', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const invite = await GuestInvite.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!invite) return res.status(404).json({ error: 'That guest link was not found' });
    if (!ctx.canManage && String(invite.createdBy) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the person who made this link can revoke it' });
    }
    invite.revoked = true;
    await invite.save();
    res.json({ ok: true });
  } catch (error) {
    fail(res, error, 'Could not revoke that guest link');
  }
});

guestFamilyRouter.get('/contributions', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const status = String(req.query.status ?? 'pending');
    const query: Record<string, unknown> = { family: ctx.family._id, invite: { $ne: null } };
    if (['pending', 'approved', 'rejected'].includes(status)) query.status = status;
    const items = await GuestContribution.find(query).sort({ createdAt: -1 }).limit(200);
    res.json({ contributions: items.map(serializeContribution) });
  } catch (error) {
    fail(res, error, 'Could not load guest contributions');
  }
});

guestFamilyRouter.post('/contributions/:id/approve', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const contribution = await GuestContribution.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!contribution) return res.status(404).json({ error: 'That contribution was not found' });
    if (contribution.status === 'approved') return res.status(409).json({ error: 'That contribution was already added' });
    if (!ctx.canManage) return res.status(403).json({ error: 'Only the family head or an admin can approve contributions' });

    const invite = contribution.invite ? await GuestInvite.findById(contribution.invite) : null;
    const contributor = contribution.contributorName || invite?.label || 'A loved one';
    const relationship = contribution.relationship || invite?.relationship || '';
    const bodyText =
      contribution.body.trim() ||
      contribution.transcript.trim() ||
      (contribution.audio ? `A voice note shared by ${contributor}.` : `A photo shared by ${contributor}.`);
    const title = (invite?.prompt || `${contributor}'s memory`).slice(0, 120);

    const memory = await Memory.create({
      family: ctx.family._id,
      owner: ctx.user._id,
      authorName: contributor,
      title,
      body: bodyText.slice(0, 5000),
      photos: contribution.photos ?? [],
      source: invite?.prompt ? 'question' : 'memory',
      question: invite?.prompt ?? '',
      visibility: 'family',
    });

    if (contribution.audio) {
      const voiceNote = await VoiceNote.create({
        family: ctx.family._id,
        owner: ctx.user._id,
        ownerName: contributor,
        title: (invite?.prompt || `${contributor}'s voice note`).slice(0, 160),
        audio: contribution.audio,
        mimeType: contribution.audioMime || 'audio/webm',
        durationSec: contribution.durationSec ?? 0,
        transcript: contribution.transcript ?? '',
        versions: contribution.transcript
          ? [{ key: 'transcript', text: contribution.transcript, ai: true, createdAt: new Date() }]
          : [],
        linkedType: 'memory',
        linkedId: memory._id,
        visibility: 'family',
      });
      memory.voiceNoteId = voiceNote._id;
      await memory.save();
      queueIndex(String(ctx.family._id), {
        sourceType: 'voice',
        sourceId: String(voiceNote._id),
        title: voiceNote.title,
        text: `Spoken by ${contributor}${relationship ? ` (${relationship})` : ''}. ${contribution.transcript}`,
      });
    }

    queueIndex(String(ctx.family._id), {
      sourceType: 'memory',
      sourceId: String(memory._id),
      title: memory.title,
      text: `By ${memory.authorName}. ${memory.body}`,
    });

    contribution.status = 'approved';
    contribution.memoryId = memory._id;
    contribution.reviewedBy = ctx.user._id;
    contribution.reviewedAt = new Date();
    await contribution.save();

    emitToFamily(String(ctx.family._id), 'memory:created', { id: String(memory._id) });
    res.json({ contribution: serializeContribution(contribution), memoryId: String(memory._id) });
  } catch (error) {
    fail(res, error, 'Could not approve that contribution');
  }
});

guestFamilyRouter.post('/contributions/:id/reject', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const contribution = await GuestContribution.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!contribution) return res.status(404).json({ error: 'That contribution was not found' });
    if (!ctx.canManage) return res.status(403).json({ error: 'Only the family head or an admin can review contributions' });
    contribution.status = 'rejected';
    contribution.reviewedBy = ctx.user._id;
    contribution.reviewedAt = new Date();
    await contribution.save();
    res.json({ contribution: serializeContribution(contribution) });
  } catch (error) {
    fail(res, error, 'Could not reject that contribution');
  }
});

guestFamilyRouter.delete('/contributions/:id', async (req, res) => {
  try {
    const ctx = await familyContext(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const contribution = await GuestContribution.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!contribution) return res.status(404).json({ error: 'That contribution was not found' });
    if (!ctx.canManage) return res.status(403).json({ error: 'Only the family head or an admin can delete contributions' });
    await contribution.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    fail(res, error, 'Could not delete that contribution');
  }
});

/* ============================ public router ================================ */

export const guestPublicRouter = Router();

export async function resolveInvite(token: string) {
  if (!/^[a-f0-9]{16,80}$/i.test(token)) return { error: 'That guest link is not valid', status: 404 as const };
  const invite = await GuestInvite.findOne({ token });
  if (!invite) return { error: 'That guest link was not found', status: 404 as const };
  if (invite.revoked) return { error: 'This guest link has been turned off', status: 410 as const };
  if (invite.expiresAt && new Date(invite.expiresAt).getTime() < Date.now()) {
    return { error: 'This guest link has expired. Ask the family for a new one.', status: 410 as const };
  }
  if (invite.maxUses && invite.uses >= invite.maxUses) {
    return { error: 'This guest link has already been used the maximum number of times', status: 410 as const };
  }
  const family = await Family.findById(invite.family);
  if (!family) return { error: 'That family could not be found', status: 404 as const };
  return { invite, family };
}

guestPublicRouter.get('/:token', async (req, res) => {
  try {
    const resolved = await resolveInvite(String(req.params.token));
    if ('error' in resolved) return res.status(resolved.status ?? 400).json({ error: resolved.error });
    const { invite, family } = resolved;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      invite: {
        familyName: family.name,
        label: invite.label,
        relationship: invite.relationship,
        prompt: invite.prompt,
        message: invite.message,
        allowedKinds: invite.allowedKinds,
        expiresAt: invite.expiresAt,
        createdByName: invite.createdByName,
      },
      aiEnabled: Boolean(env.openaiApiKey || env.geminiApiKey),
    });
  } catch {
    res.status(500).json({ error: 'Could not open that guest link' });
  }
});

guestPublicRouter.post('/:token/transcribe', async (req, res) => {
  try {
    const ip = String(req.ip ?? req.headers['x-forwarded-for'] ?? 'guest');
    if (!rateLimit(`guest-transcribe:${ip}`, 20, 10 * 60 * 1000)) {
      void checkGuestSpam('guest', ip);
      return res.status(429).json({ error: 'Too many recordings in a short time. Please wait a minute and try again.' });
    }
    const resolved = await resolveInvite(String(req.params.token));
    if ('error' in resolved) return res.status(resolved.status ?? 400).json({ error: resolved.error });
    if (!env.openaiApiKey && !env.geminiApiKey) {
      return res.status(503).json({ error: 'Voice transcription is not configured yet. You can still send your recording.' });
    }
    const data = z
      .object({
        audio: z.string().min(32, 'Record something first').max(40_000_000),
        mimeType: z.string().max(80).optional(),
      })
      .parse(req.body ?? {});
    const result = await transcribeAudio({
      audio: data.audio,
      mimeType: data.mimeType,
      prompt: resolved.invite.prompt || undefined,
    });
    res.json({ transcript: result.text, provider: result.provider });
  } catch (error) {
    fail(res, error, 'Could not transcribe that recording');
  }
});

guestPublicRouter.post('/:token/submit', async (req, res) => {
  try {
    const ip = String(req.ip ?? req.headers['x-forwarded-for'] ?? 'guest');
    if (!rateLimit(`guest-submit:${ip}`, 15, 10 * 60 * 1000)) {
      void checkGuestSpam('guest', ip);
      return res.status(429).json({ error: 'Too many submissions in a short time. Please wait a few minutes.' });
    }
    const resolved = await resolveInvite(String(req.params.token));
    if ('error' in resolved) return res.status(resolved.status ?? 400).json({ error: resolved.error });
    const { invite, family } = resolved;

    const data = z
      .object({
        kind: z.enum(['voice', 'photo', 'text']),
        contributorName: z.string().trim().max(80).optional(),
        relationship: z.string().trim().max(80).optional(),
        body: z.string().trim().max(5000).optional(),
        photos: z.array(z.string().min(16)).max(6).optional(),
        audio: z.string().min(16).max(40_000_000).optional(),
        audioMime: z.string().max(80).optional(),
        durationSec: z.number().nonnegative().max(3600).optional(),
        transcript: z.string().max(12000).optional(),
      })
      .parse(req.body ?? {});

    if (!invite.allowedKinds.includes(data.kind)) {
      return res.status(400).json({ error: 'That kind of contribution is not allowed on this link' });
    }
    if (data.kind === 'voice' && !data.audio) return res.status(400).json({ error: 'Record a voice note first' });
    if (data.kind === 'photo' && !(data.photos ?? []).length) return res.status(400).json({ error: 'Choose at least one photo' });
    if (data.kind === 'text' && !data.body) return res.status(400).json({ error: 'Write a few words first' });

    const policy = await getGuestPolicy();
    if ((data.photos ?? []).length > policy.maxPhotosPerSubmission) {
      return res.status(400).json({ error: `You can share up to ${policy.maxPhotosPerSubmission} photos at a time.` });
    }
    if ((data.durationSec ?? 0) > policy.maxAudioSeconds) {
      return res.status(400).json({ error: `Voice notes can be up to ${Math.round(policy.maxAudioSeconds / 60)} minute(s) long.` });
    }
    for (const text of [data.body ?? '', data.transcript ?? '']) {
      const violation = textViolatesPolicy(text, policy);
      if (violation) return res.status(400).json({ error: violation });
    }
    const textModeration = await moderateText(`${data.body ?? ''}\n${data.transcript ?? ''}`);
    if (!textModeration.ok) return res.status(422).json({ error: textModeration.reason || 'This message could not be accepted.' });
    const imageModeration = await moderateImages(data.photos ?? []);
    if (!imageModeration.ok) return res.status(422).json({ error: imageModeration.reason || 'One of these photos could not be accepted.' });

    const contributorName = data.contributorName?.trim() || invite.label || 'A loved one';
    const photoUrls: string[] = [];
    for (const photo of data.photos ?? []) {
      const stored = await storeMedia({
        familyId: String(invite.family),
        userId: null,
        family,
        dataUrl: photo,
        kind: 'image',
        filename: `guest-photo-${contributorName}`,
        enforceQuota: true,
      });
      photoUrls.push(stored.url);
    }

    let audioUrl = '';
    let audioMime = data.audioMime ?? '';
    if (data.kind === 'voice' && data.audio) {
      const stored = await storeMedia({
        familyId: String(invite.family),
        userId: null,
        family,
        dataUrl: data.audio,
        kind: 'audio',
        filename: `guest-voice-${contributorName}`,
        durationSec: data.durationSec ?? 0,
        enforceQuota: true,
      });
      audioUrl = stored.url;
      audioMime = stored.asset.mimeType || audioMime || 'audio/webm';
    }

    const contribution = await GuestContribution.create({
      family: invite.family,
      invite: invite._id,
      kind: data.kind,
      contributorName,
      relationship: data.relationship?.trim() || invite.relationship || '',
      body: data.body ?? '',
      photos: photoUrls,
      audio: audioUrl,
      audioMime,
      durationSec: data.durationSec ?? 0,
      transcript: data.transcript ?? '',
      status: 'pending',
    });

    invite.uses += 1;
    await invite.save();

    await notifyFamily(family, {
      actorName: contributorName,
      type: 'guest',
      title: `${contributorName} sent a ${data.kind === 'voice' ? 'voice note' : data.kind === 'photo' ? 'photo' : 'memory'}`,
      body: invite.prompt || `${contributorName}${invite.relationship ? ` (${invite.relationship})` : ''} contributed through your guest link. Review it in Invite.`,
      link: '/dashboard/invite',
    }).catch(() => undefined);
    emitToFamily(String(invite.family), 'guest:submitted', { id: String(contribution._id) });

    res.status(201).json({
      ok: true,
      pending: true,
      message: `Thank you, ${contributorName}! ${family.name} will receive your contribution for review.`,
    });
  } catch (error) {
    fail(res, error, 'Could not send that contribution');
  }
});
