import { Router, type Request, type Response } from 'express';
import fs from 'node:fs';
import { Types } from 'mongoose';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireTrialAccess } from '../middleware/trial.js';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { ensureFamily } from './family-helpers.js';
import {
  createUploadToken,
  deleteMediaAsset,
  mediaPathOf,
  storeMedia,
  verifyUploadToken,
} from '../services/media.js';

export const mediaRouter = Router();

const uploadSchema = z.object({
  dataUrl: z.string().min(32, 'Choose a file to upload'),
  thumbDataUrl: z.string().optional(),
  filename: z.string().max(240).optional(),
  kind: z.enum(['image', 'audio', 'video', 'file']).optional(),
  takenAt: z.string().optional(),
  durationSec: z.number().nonnegative().optional(),
  width: z.number().nonnegative().optional(),
  height: z.number().nonnegative().optional(),
});

function serializeAsset(asset: any) {
  return {
    id: String(asset._id),
    url: `/api/media/${String(asset._id)}`,
    kind: asset.kind,
    filename: asset.filename,
    mimeType: asset.mimeType,
    bytes: asset.bytes,
    width: asset.width ?? 0,
    height: asset.height ?? 0,
    durationSec: asset.durationSec ?? 0,
    takenAt: asset.takenAt ?? null,
    thumbUrl: asset.thumbKey ? `/api/media/${String(asset._id)}?thumb=1` : '',
    createdAt: asset.createdAt,
  };
}

function fail(res: Response, error: any, fallback: string) {
  const message = error?.issues?.[0]?.message ?? error?.message ?? fallback;
  const status = typeof error?.status === 'number' ? error.status : 400;
  res.status(status).json({ error: message });
}

/** Step 1 of the direct-upload flow: get a short-lived signed upload token. */
mediaRouter.post('/sign', requireAuth, requireTrialAccess, async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const family = await ensureFamily(user as any);
    const maxBytes = Math.min(200 * 1024 * 1024, Math.max(1024 * 1024, Number(req.body?.maxBytes) || 60 * 1024 * 1024));
    const token = createUploadToken({ familyId: String(family._id), userId: String(user._id), maxBytes });
    res.json({ uploadUrl: '/api/media/upload', token, expiresInSec: 900, maxBytes });
  } catch (error) {
    fail(res, error, 'Could not start that upload');
  }
});

/** Step 2: upload with the signed token (no login header needed, e.g. guest links). */
mediaRouter.post('/upload', async (req: Request, res: Response) => {
  try {
    const { token, ...rest } = req.body ?? {};
    const decoded = verifyUploadToken(String(token ?? ''));
    if (!decoded) return res.status(401).json({ error: 'That upload link has expired. Please try again.' });
    const data = uploadSchema.parse(rest);
    const family = await Family.findById(decoded.familyId);
    if (!family) return res.status(404).json({ error: 'That family was not found' });
    const payload = Buffer.byteLength(String(data.dataUrl), 'utf8');
    if (payload > decoded.maxBytes * 1.4) return res.status(413).json({ error: 'That file is too large.' });

    const stored = await storeMedia({
      familyId: decoded.familyId,
      userId: decoded.userId,
      family,
      enforceQuota: true,
      ...data,
    });
    res.status(201).json({ asset: serializeAsset(stored.asset), url: stored.url, deduped: stored.deduped });
  } catch (error) {
    fail(res, error, 'Could not upload that file');
  }
});

/** Convenience upload for logged-in family members. */
mediaRouter.post('/', requireAuth, requireTrialAccess, async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const family = await ensureFamily(user as any);
    const data = uploadSchema.parse(req.body ?? {});
    const stored = await storeMedia({
      familyId: String(family._id),
      userId: String(user._id),
      family,
      enforceQuota: true,
      ...data,
    });
    res.status(201).json({ asset: serializeAsset(stored.asset), url: stored.url, deduped: stored.deduped });
  } catch (error) {
    fail(res, error, 'Could not upload that file');
  }
});

/** Public, unguessable-id streaming with HTTP Range support for audio/video. */
mediaRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) return res.status(404).json({ error: 'That file was not found' });
    const asset = await MediaAsset.findById(id);
    if (!asset) return res.status(404).json({ error: 'That file was not found' });
    const thumb = req.query.thumb === '1' && Boolean(asset.thumbKey);
    const filePath = mediaPathOf(asset, thumb);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'That file was not found' });

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const mimeType = thumb ? (/\.png$/.test(filePath) ? 'image/png' : 'image/jpeg') : asset.mimeType;
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(asset.filename || 'storybook-media')}"`);

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      const start = match?.[1] ? Number(match[1]) : 0;
      const end = match?.[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`);
        return res.end();
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(end - start + 1));
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
    res.setHeader('Content-Length', String(total));
    fs.createReadStream(filePath).pipe(res);
  } catch {
    res.status(500).json({ error: 'Could not open that file' });
  }
});

mediaRouter.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ error: 'Please log in to continue' });
    const family = await ensureFamily(user as any);
    const asset = await MediaAsset.findOne({ _id: req.params.id as any, family: family._id });
    if (!asset) return res.status(404).json({ error: 'That file was not found' });
    const isOwner = String(asset.owner) === String(user._id) || String(family.owner) === String(user._id);
    if (!isOwner) return res.status(403).json({ error: 'Only the person who uploaded it can delete it' });
    await deleteMediaAsset(asset);
    res.json({ ok: true });
  } catch (error) {
    fail(res, error, 'Could not delete that file');
  }
});
