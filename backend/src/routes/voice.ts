import { Router, type Response } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { VoiceNote } from '../models/VoiceNote.js';
import { Memory } from '../models/Memory.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { ensureFamily } from './family-helpers.js';
import { assertFamilyStorageAvailable, bytesOf } from '../services/storage.js';
import { deleteMediaAsset, storeMedia } from '../services/media.js';
import { queueIndex, removeArchiveSource } from '../services/archive.js';
import { emitToFamily } from '../services/realtime.js';

export const voiceRouter = Router();

const LINK_TYPES = ['memory', 'question', 'lovedOne', 'album', 'capsule', 'timeline', 'none'] as const;

export function serializeVoiceNote(note: any, userId?: string) {
  return {
    id: String(note._id),
    title: note.title ?? 'Voice note',
    audio: note.audio,
    mimeType: note.mimeType ?? 'audio/webm',
    durationSec: note.durationSec ?? 0,
    transcript: note.transcript ?? '',
    versions: (note.versions ?? []).map((version: any) => ({
      id: String(version._id),
      key: version.key,
      text: version.text,
      ai: Boolean(version.ai),
      createdAt: version.createdAt,
    })),
    linkedType: note.linkedType ?? 'none',
    linkedId: note.linkedId ? String(note.linkedId) : null,
    visibility: note.visibility ?? 'family',
    ownerName: note.ownerName ?? 'Family member',
    ownerId: String(note.owner),
    mine: userId ? String(note.owner) === userId : false,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt ?? note.createdAt,
  };
}

async function context(req: AuthedRequest) {
  if (!req.userId) return null;
  const user = await User.findById(req.userId);
  if (!user) return null;
  const family = await ensureFamily(user as any);
  return { user, family };
}

function fail(res: Response, error: any, fallback: string) {
  const message = error?.issues?.[0]?.message ?? error?.message ?? fallback;
  const status = typeof error?.status === 'number' ? error.status : 400;
  res.status(status).json({ error: message });
}

async function resolveAudioLink(
  audio: string,
  ctx: { user: any; family: any },
  mimeType?: string,
  durationSec?: number,
): Promise<{ url: string; mimeType: string }> {
  if (/^\/api\/media\/[a-f0-9]{24}$/i.test(audio)) {
    const asset = await MediaAsset.findOne({ _id: audio.slice('/api/media/'.length) as any, family: ctx.family._id });
    if (!asset) throw Object.assign(new Error('That recording was not found'), { status: 404 });
    return { url: audio, mimeType: asset.mimeType || mimeType || 'audio/webm' };
  }
  if (/^data:audio\/[a-z0-9.+-]+;base64,/i.test(audio)) {
    const stored = await storeMedia({
      familyId: String(ctx.family._id),
      userId: String(ctx.user._id),
      family: ctx.family,
      dataUrl: audio,
      kind: 'audio',
      filename: 'voice-note',
      durationSec,
      enforceQuota: true,
    });
    return { url: stored.url, mimeType: stored.asset.mimeType || mimeType || 'audio/webm' };
  }
  throw new Error('Add a recording first');
}

async function applyLink(note: any, familyId: unknown, ownerId: string, familyOwnerId: string) {
  const linkedType = note.linkedType ?? 'none';
  if (linkedType === 'memory' && note.linkedId) {
    const memory = await Memory.findOne({ _id: note.linkedId, family: familyId });
    if (!memory) throw Object.assign(new Error('That memory was not found'), { status: 404 });
    if (String(memory.owner) !== ownerId && String(familyOwnerId) !== ownerId) {
      throw Object.assign(new Error('Only the person who shared that memory can attach a voice note to it'), { status: 403 });
    }
    memory.voiceNoteId = note._id;
    await memory.save();
  }
}

async function syncArchive(note: any) {
  const familyId = String(note.family);
  if (!note.transcript?.trim()) {
    await removeArchiveSource(familyId, 'voice', String(note._id));
    return;
  }
  queueIndex(familyId, {
    sourceType: 'voice',
    sourceId: String(note._id),
    title: note.title || 'Voice note',
    text: `Spoken by ${note.ownerName || 'a family member'}. ${note.transcript}\n${(note.versions ?? [])
      .map((version: any) => version.text)
      .filter(Boolean)
      .join('\n')}`,
  });
}

voiceRouter.get('/', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const userId = String(ctx.user._id);
    const q = String(req.query.q ?? '').trim();
    const query: Record<string, unknown> = {
      family: ctx.family._id,
      $or: [{ visibility: 'family' }, { owner: ctx.user._id }],
    };
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$and = [{ $or: [{ title: rx }, { transcript: rx }, { 'versions.text': rx }] }];
    }
    const notes = await VoiceNote.find(query).sort({ createdAt: -1 }).limit(200);
    res.json({ voiceNotes: notes.map((note) => serializeVoiceNote(note, userId)) });
  } catch (error) {
    fail(res, error, 'Could not load voice notes');
  }
});

voiceRouter.post('/', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        title: z.string().trim().max(160).optional(),
        audio: z.string().min(16, 'Record something first').max(45_000_000),
        mimeType: z.string().max(80).optional(),
        durationSec: z.number().nonnegative().max(3600).optional(),
        transcript: z.string().max(12000).optional(),
        linkTo: z
          .object({
            type: z.enum(LINK_TYPES),
            id: z.string().max(40).optional(),
          })
          .optional(),
      })
      .parse(req.body);

    const resolved = await resolveAudioLink(data.audio, ctx, data.mimeType, data.durationSec);
    const note = await VoiceNote.create({
      family: ctx.family._id,
      owner: ctx.user._id,
      ownerName: ctx.user.name,
      title: data.title?.trim() || 'Voice note',
      audio: resolved.url,
      mimeType: resolved.mimeType,
      durationSec: data.durationSec ?? 0,
      transcript: data.transcript?.trim() ?? '',
      versions: data.transcript?.trim()
        ? [{ key: 'transcript', text: data.transcript.trim(), ai: true, createdAt: new Date() }]
        : [],
      linkedType: data.linkTo?.type ?? 'none',
      linkedId: data.linkTo?.type !== 'none' && data.linkTo?.id && Types.ObjectId.isValid(data.linkTo.id) ? data.linkTo.id : null,
      visibility: 'family',
    });
    await applyLink(note, ctx.family._id, String(ctx.user._id), String(ctx.family.owner));
    await syncArchive(note);
    emitToFamily(String(ctx.family._id), 'voice:created', { id: String(note._id) });
    res.status(201).json({ voiceNote: serializeVoiceNote(note, String(ctx.user._id)) });
  } catch (error) {
    fail(res, error, 'Could not save that voice note');
  }
});

voiceRouter.patch('/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const note = await VoiceNote.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!note) return res.status(404).json({ error: 'That voice note was not found' });
    const isOwner = String(note.owner) === String(ctx.user._id) || String(ctx.family.owner) === String(ctx.user._id);
    if (!isOwner) return res.status(403).json({ error: 'Only the person who recorded it can change it' });

    const data = z
      .object({
        title: z.string().trim().max(160).optional(),
        transcript: z.string().max(12000).optional(),
        visibility: z.enum(['family', 'private']).optional(),
        linkedType: z.enum(LINK_TYPES).optional(),
        linkedId: z.string().max(40).nullable().optional(),
        version: z
          .object({
            key: z.enum(['transcript', 'polished', 'narrative']),
            text: z.string().trim().max(12000),
            ai: z.boolean().optional(),
          })
          .optional(),
      })
      .parse(req.body);

    if (data.title !== undefined) note.title = data.title;
    if (data.visibility !== undefined) note.visibility = data.visibility;
    if (data.transcript !== undefined) {
      note.transcript = data.transcript;
      const existing = note.versions.find((version) => version.key === 'transcript');
      if (existing) {
        existing.text = data.transcript;
        existing.ai = false;
      } else if (data.transcript) {
        note.versions.push({ key: 'transcript', text: data.transcript, ai: false, createdAt: new Date() } as any);
      }
    }
    if (data.version?.text) {
      const existing = note.versions.find((version) => version.key === data.version!.key);
      if (existing) {
        existing.text = data.version.text;
        existing.ai = data.version.ai ?? true;
        existing.createdAt = new Date();
      } else {
        note.versions.push({
          key: data.version.key,
          text: data.version.text,
          ai: data.version.ai ?? true,
          createdAt: new Date(),
        } as any);
      }
    }
    if (data.linkedType !== undefined || data.linkedId !== undefined) {
      const previousMemory = note.linkedType === 'memory' && note.linkedId ? note.linkedId : null;
      const nextType = data.linkedType ?? note.linkedType;
      const nextId = data.linkedId !== undefined ? data.linkedId : note.linkedId ? String(note.linkedId) : null;
      if (nextType === 'none' || !nextId || !Types.ObjectId.isValid(nextId)) {
        note.linkedType = 'none';
        note.linkedId = null;
      } else {
        note.linkedType = nextType;
        note.linkedId = nextId as any;
        await applyLink(note, ctx.family._id, String(ctx.user._id), String(ctx.family.owner));
      }
      if (previousMemory && String(previousMemory) !== String(note.linkedId)) {
        await Memory.updateOne({ _id: previousMemory, voiceNoteId: note._id }, { $set: { voiceNoteId: null } });
      }
    }
    await note.save();
    await syncArchive(note);
    res.json({ voiceNote: serializeVoiceNote(note, String(ctx.user._id)) });
  } catch (error) {
    fail(res, error, 'Could not update that voice note');
  }
});

voiceRouter.delete('/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const note = await VoiceNote.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!note) return res.status(404).json({ error: 'That voice note was not found' });
    const isOwner = String(note.owner) === String(ctx.user._id) || String(ctx.family.owner) === String(ctx.user._id);
    if (!isOwner) return res.status(403).json({ error: 'Only the person who recorded it can delete it' });

    await Memory.updateMany({ voiceNoteId: note._id }, { $set: { voiceNoteId: null } });
    await removeArchiveSource(String(ctx.family._id), 'voice', String(note._id));
    const mediaMatch = /^\/api\/media\/([a-f0-9]{24})$/i.exec(note.audio);
    if (mediaMatch) {
      const asset = await MediaAsset.findOne({ _id: mediaMatch[1] as any, family: ctx.family._id });
      if (asset) await deleteMediaAsset(asset).catch(() => undefined);
    }
    await note.deleteOne();
    emitToFamily(String(ctx.family._id), 'voice:deleted', { id: String(note._id) });
    res.json({ ok: true });
  } catch (error) {
    fail(res, error, 'Could not delete that voice note');
  }
});
