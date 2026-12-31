import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Types } from 'mongoose';
import { MediaAsset, type IMediaAsset, type MediaKind } from '../models/MediaAsset.js';
import { env } from '../config/env.js';
import { assertFamilyStorageAvailable, type StorageFamily } from './storage.js';

const MEDIA_ROOT = fileURLToPath(new URL(`../../${env.mediaDir.replace(/\\/g, '/')}`, import.meta.url));

export function mediaRoot() {
  return MEDIA_ROOT;
}

export function parseDataUrl(value: string): { mimeType: string; buffer: Buffer } | null {
  const match = /^data:([a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(String(value ?? '').trim());
  if (!match) return null;
  try {
    return { mimeType: match[1].toLowerCase(), buffer: Buffer.from(match[2].replace(/\s+/g, ''), 'base64') };
  } catch {
    return null;
  }
}

export function inferKind(mimeType: string): MediaKind {
  if (/^image\//i.test(mimeType)) return 'image';
  if (/^audio\//i.test(mimeType)) return 'audio';
  if (/^video\//i.test(mimeType)) return 'video';
  return 'file';
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/aac': 'aac',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

export function extensionFor(mimeType: string) {
  return EXTENSIONS[mimeType.toLowerCase()] ?? 'bin';
}

/** Minimal EXIF DateTimeOriginal reader for JPEG photos (no dependency). */
export function extractExifDate(buffer: Buffer): Date | null {
  try {
    if (buffer.length < 12 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
    let offset = 2;
    while (offset + 4 < buffer.length) {
      if (buffer[offset] !== 0xff) break;
      const marker = buffer[offset + 1];
      if (marker === 0xda || marker === 0xd9) break;
      const length = buffer.readUInt16BE(offset + 2);
      if (length < 2) break;
      if (marker === 0xe1 && buffer.slice(offset + 4, offset + 10).toString('latin1') === 'Exif\0\0') {
        const tiff = offset + 10;
        const little = buffer.slice(tiff, tiff + 2).toString('latin1') === 'II';
        const u16 = (at: number) => (little ? buffer.readUInt16LE(at) : buffer.readUInt16BE(at));
        const u32 = (at: number) => (little ? buffer.readUInt32LE(at) : buffer.readUInt32BE(at));
        const ifd0 = tiff + u32(tiff + 4);
        const readIfd = (start: number): Map<number, { count: number; valueOffset: number }> => {
          const map = new Map<number, { count: number; valueOffset: number }>();
          const count = u16(start);
          for (let i = 0; i < count; i += 1) {
            const entry = start + 2 + i * 12;
            map.set(u16(entry), { count: u32(entry + 4), valueOffset: entry + 8 });
          }
          return map;
        };
        const ifd = readIfd(ifd0);
        const dateEntry = (() => {
          const exifPointer = ifd.get(0x8769);
          if (!exifPointer) return null;
          return readIfd(tiff + u32(exifPointer.valueOffset)).get(0x9003) ?? null;
        })();
        if (!dateEntry) return null;
        const valueAt = tiff + u32(dateEntry.valueOffset);
        const raw = buffer.slice(valueAt, valueAt + 19).toString('latin1');
        const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(raw);
        if (!match) return null;
        const date = new Date(
          Number(match[1]),
          Number(match[2]) - 1,
          Number(match[3]),
          Number(match[4]),
          Number(match[5]),
          Number(match[6]),
        );
        return Number.isNaN(date.getTime()) ? null : date;
      }
      offset += 2 + length;
    }
  } catch {
    // Malformed EXIF should never block an upload.
  }
  return null;
}

/* --------------------------- signed upload tokens -------------------------- */

export function createUploadToken(input: { familyId: string; userId: string; maxBytes?: number; ttlSec?: number }) {
  const exp = Math.floor(Date.now() / 1000) + (input.ttlSec ?? 900);
  const maxBytes = input.maxBytes ?? 60 * 1024 * 1024;
  const payload = `${input.familyId}.${input.userId}.${exp}.${maxBytes}`;
  const sig = crypto.createHmac('sha256', env.mediaSignSecret).update(payload).digest('base64url');
  return `${Buffer.from(payload, 'utf8').toString('base64url')}.${sig}`;
}

export function verifyUploadToken(token: string): { familyId: string; userId: string; maxBytes: number } | null {
  try {
    const [body, sig] = String(token ?? '').split('.');
    if (!body || !sig) return null;
    const payload = Buffer.from(body, 'base64url').toString('utf8');
    const expected = crypto.createHmac('sha256', env.mediaSignSecret).update(payload).digest('base64url');
    const left = Buffer.from(sig);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    const [familyId, userId, exp, maxBytes] = payload.split('.');
    if (!Types.ObjectId.isValid(familyId) || !Types.ObjectId.isValid(userId)) return null;
    if (Number(exp) < Math.floor(Date.now() / 1000)) return null;
    return { familyId, userId, maxBytes: Number(maxBytes) || 60 * 1024 * 1024 };
  } catch {
    return null;
  }
}

/* -------------------------------- storage --------------------------------- */

export type StoreMediaInput = {
  familyId: string | null;
  userId: string | null;
  dataUrl: string;
  thumbDataUrl?: string;
  filename?: string;
  kind?: MediaKind;
  takenAt?: string | Date | null;
  durationSec?: number;
  width?: number;
  height?: number;
  family?: (StorageFamily & { _id: unknown }) | null;
  enforceQuota?: boolean;
  visibility?: string;
};

export type StoredMedia = {
  asset: IMediaAsset;
  url: string;
  deduped: boolean;
};

export async function storeMedia(input: StoreMediaInput): Promise<StoredMedia> {
  const parsed = parseDataUrl(input.dataUrl);
  if (!parsed) throw Object.assign(new Error('Upload must be a base64 data URL'), { status: 400 });
  const { mimeType, buffer } = parsed;
  if (!buffer.length) throw Object.assign(new Error('That upload was empty'), { status: 400 });

  const thumb = input.thumbDataUrl ? parseDataUrl(input.thumbDataUrl) : null;
  const totalBytes = buffer.length + (thumb?.buffer.length ?? 0);
  if (input.family && input.enforceQuota !== false) {
    await assertFamilyStorageAvailable(input.family, totalBytes);
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const familyId = input.familyId && Types.ObjectId.isValid(input.familyId) ? new Types.ObjectId(input.familyId) : null;
  const existing = familyId ? await MediaAsset.findOne({ family: familyId, sha256 }) : await MediaAsset.findOne({ family: null, sha256 });
  if (existing) return { asset: existing, url: `/api/media/${String(existing._id)}`, deduped: true };

  const kind = input.kind ?? inferKind(mimeType);
  const ext = extensionFor(mimeType);
  const folder = familyId ? String(familyId) : 'global';
  const storageKey = `${folder}/${sha256.slice(0, 16)}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const absolute = path.join(MEDIA_ROOT, storageKey);
  await fs.mkdir(path.dirname(absolute), { recursive: true });
  await fs.writeFile(absolute, buffer);

  let thumbKey = '';
  if (thumb) {
    thumbKey = `${folder}/${sha256.slice(0, 16)}-${crypto.randomBytes(4).toString('hex')}-thumb.${extensionFor(thumb.mimeType)}`;
    const thumbAbsolute = path.join(MEDIA_ROOT, thumbKey);
    await fs.mkdir(path.dirname(thumbAbsolute), { recursive: true });
    await fs.writeFile(thumbAbsolute, thumb.buffer);
  }

  let takenAt: Date | null = null;
  if (input.takenAt) {
    const parsedDate = new Date(input.takenAt);
    if (!Number.isNaN(parsedDate.getTime())) takenAt = parsedDate;
  }
  if (!takenAt && kind === 'image') takenAt = extractExifDate(buffer);

  const asset = await MediaAsset.create({
    family: familyId,
    owner: input.userId && Types.ObjectId.isValid(input.userId) ? new Types.ObjectId(input.userId) : null,
    kind,
    filename: (input.filename ?? '').slice(0, 240),
    mimeType,
    bytes: totalBytes,
    sha256,
    storageKey,
    thumbKey,
    width: Math.round(input.width ?? 0),
    height: Math.round(input.height ?? 0),
    durationSec: Number(input.durationSec ?? 0) || 0,
    takenAt,
    createdAt: new Date(),
  });

  return { asset, url: `/api/media/${String(asset._id)}`, deduped: false };
}

export function mediaPathOf(asset: Pick<IMediaAsset, 'storageKey' | 'thumbKey'>, thumb = false) {
  const key = thumb && asset.thumbKey ? asset.thumbKey : asset.storageKey;
  return path.join(MEDIA_ROOT, key);
}

export async function readMediaBuffer(asset: Pick<IMediaAsset, 'storageKey'>): Promise<Buffer | null> {
  try {
    return await fs.readFile(mediaPathOf(asset));
  } catch {
    return null;
  }
}

/** Resolve stored photo references (data URLs or /api/media/<id>) into JPEG data URLs for the PDF writer. */
export async function photoToJpegDataUrl(value: string): Promise<string> {
  const raw = String(value ?? '').trim();
  if (/^data:image\/jpe?g;base64,/i.test(raw)) return raw;
  const match = /^\/api\/media\/([a-f0-9]{24})$/i.exec(raw);
  if (!match) return '';
  const asset = await MediaAsset.findById(match[1]).lean().catch(() => null);
  if (!asset || !/^image\/jpe?g$/i.test(asset.mimeType)) return '';
  const buffer = await readMediaBuffer(asset as any);
  if (!buffer) return '';
  return `data:image/jpeg;base64,${buffer.toString('base64')}`;
}

export async function resolvePhotoList(values: string[], limit = 24): Promise<string[]> {
  const resolved: string[] = [];
  for (const value of values.slice(0, limit)) {
    const data = await photoToJpegDataUrl(value);
    if (data) resolved.push(data);
  }
  return resolved;
}

export async function deleteMediaAsset(asset: IMediaAsset) {
  await Promise.all([
    fs.unlink(mediaPathOf(asset)).catch(() => undefined),
    asset.thumbKey ? fs.unlink(mediaPathOf(asset, true)).catch(() => undefined) : Promise.resolve(),
  ]);
  await asset.deleteOne();
}

/** Remove media rows whose file has gone missing from disk (admin maintenance). */
export async function findOrphanMedia(): Promise<IMediaAsset[]> {
  const assets = await MediaAsset.find().limit(5000);
  const orphans: IMediaAsset[] = [];
  for (const asset of assets) {
    try {
      await fs.access(mediaPathOf(asset));
    } catch {
      orphans.push(asset);
    }
  }
  return orphans;
}
