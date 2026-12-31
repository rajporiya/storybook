import { Types } from 'mongoose';
import { Memory } from '../models/Memory.js';
import { LovedOne } from '../models/LovedOne.js';
import { Album } from '../models/Album.js';
import { Timeline } from '../models/Timeline.js';
import { Capsule } from '../models/Capsule.js';
import { LibraryPhoto } from '../models/LibraryPhoto.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { VoiceNote } from '../models/VoiceNote.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { User } from '../models/User.js';

export const MB = 1024 * 1024;

/** Plan defaults, in megabytes. Admin overrides on a user can raise a family's shared cap. */
export const PLAN_STORAGE_LIMIT_MB = {
  free: 1024,
  premium: 102400,
} as const;

export type StoragePlan = keyof typeof PLAN_STORAGE_LIMIT_MB;

export type StorageFamily = {
  _id?: unknown;
  plan?: string | null;
  storageLimitMb?: number | null;
  members?: { user?: unknown }[];
};

export function planStorageLimitMb(plan?: string | null): number {
  return PLAN_STORAGE_LIMIT_MB[plan === 'premium' ? 'premium' : 'free'];
}

export function bytesOf(value: unknown): number {
  return typeof value === 'string' && value ? Buffer.byteLength(value, 'utf8') : 0;
}

/** Counts either plain URL/data-URL strings or `{ url }` photo objects. */
export function bytesOfList(values: unknown): number {
  if (!Array.isArray(values)) return 0;
  return values.reduce((total, value) => {
    if (typeof value === 'string') return total + bytesOf(value);
    const url = (value as { url?: unknown } | null)?.url;
    return total + bytesOf(url);
  }, 0);
}

export function formatStorageAmount(mb: number): string {
  if (!Number.isFinite(mb) || mb <= 0) return '0 MB';
  if (mb >= 1024 * 1024) {
    const tb = mb / (1024 * 1024);
    return `${Number.isInteger(tb) ? tb : tb.toFixed(2)} TB`;
  }
  if (mb >= 1024) {
    const gb = mb / 1024;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
  }
  if (mb >= 1) return `${Math.round(mb)} MB`;
  return `${Math.max(1, Math.round(mb * 1024))} KB`;
}

const strBytes = (expression: unknown) => ({ $strLenBytes: { $ifNull: [expression, ''] } });

const arrayStrBytes = (field: string) => ({
  $sum: {
    $map: {
      input: { $ifNull: [field, []] },
      as: 'item',
      in: strBytes('$$item'),
    },
  },
});

const albumBytes = () => ({
  $add: [
    {
      $sum: {
        $map: {
          input: { $ifNull: ['$photos', []] },
          as: 'photo',
          in: strBytes('$$photo.url'),
        },
      },
    },
    {
      $cond: [
        { $eq: [{ $size: { $ifNull: ['$photos', []] } }, 0] },
        strBytes('$cover'),
        0,
      ],
    },
  ],
});

const timelineBytes = () => ({
  $sum: {
    $map: {
      input: { $ifNull: ['$events', []] },
      as: 'event',
      in: strBytes('$$event.photo'),
    },
  },
});

async function sumByField(
  model: any,
  groupField: string,
  amountExpression: unknown,
  match: Record<string, unknown> = {},
): Promise<Map<string, number>> {
  const pipeline: any[] = [];
  if (Object.keys(match).length) pipeline.push({ $match: match });
  pipeline.push({ $group: { _id: `$${groupField}`, bytes: { $sum: amountExpression } } });
  const rows: any[] = await model.aggregate(pipeline);
  const map = new Map<string, number>();
  for (const row of rows) {
    if (row?._id == null) continue;
    map.set(String(row._id), Math.max(0, Math.round(Number(row.bytes) || 0)));
  }
  return map;
}

function mergeMaps(maps: Map<string, number>[]): Map<string, number> {
  const total = new Map<string, number>();
  for (const map of maps) {
    for (const [key, value] of map) {
      total.set(key, (total.get(key) ?? 0) + value);
    }
  }
  return total;
}

/** Bytes of content created by each user (photos, covers, capsules and chat media). */
export async function getUserStorageMap(userIds: Types.ObjectId[]): Promise<Map<string, number>> {
  if (!userIds.length) return new Map();
  const matchFor = (field: string) => ({ [field]: { $in: userIds } });
  const maps = await Promise.all([
    sumByField(Memory, 'owner', arrayStrBytes('$photos'), matchFor('owner')),
    sumByField(LibraryPhoto, 'createdBy', strBytes('$photo'), matchFor('createdBy')),
    sumByField(Album, 'createdBy', albumBytes(), matchFor('createdBy')),
    sumByField(LovedOne, 'createdBy', strBytes('$photo'), matchFor('createdBy')),
    sumByField(Timeline, 'createdBy', timelineBytes(), matchFor('createdBy')),
    sumByField(Capsule, 'createdBy', arrayStrBytes('$photos'), matchFor('createdBy')),
    sumByField(ChatMessage, 'sender', strBytes('$media'), matchFor('sender')),
    sumByField(VoiceNote, 'owner', strBytes('$audio'), matchFor('owner')),
    sumByField(MediaAsset, 'owner', { $ifNull: ['$bytes', 0] }, matchFor('owner')),
  ]);
  return mergeMaps(maps);
}

/** Bytes of content stored in each family's shared library. */
export async function getFamilyStorageMap(familyIds?: Types.ObjectId[]): Promise<Map<string, number>> {
  if (familyIds && !familyIds.length) return new Map();
  const match = familyIds ? { family: { $in: familyIds } } : {};
  const maps = await Promise.all([
    sumByField(Memory, 'family', arrayStrBytes('$photos'), match),
    sumByField(LibraryPhoto, 'family', strBytes('$photo'), match),
    sumByField(Album, 'family', albumBytes(), match),
    sumByField(LovedOne, 'family', strBytes('$photo'), match),
    sumByField(Timeline, 'family', timelineBytes(), match),
    sumByField(Capsule, 'family', arrayStrBytes('$photos'), match),
    sumByField(ChatMessage, 'family', strBytes('$media'), match),
    sumByField(VoiceNote, 'family', strBytes('$audio'), match),
    sumByField(MediaAsset, 'family', { $ifNull: ['$bytes', 0] }, match),
  ]);
  return mergeMaps(maps);
}

export async function getFamilyStorageBytes(familyId: unknown): Promise<number> {
  const id = String(familyId);
  if (!Types.ObjectId.isValid(id)) return 0;
  const map = await getFamilyStorageMap([new Types.ObjectId(id)]);
  return map.get(id) ?? 0;
}

export async function getPlatformStorageBytes(): Promise<number> {
  const map = await getFamilyStorageMap();
  let total = 0;
  for (const value of map.values()) total += value;
  return total;
}

/**
 * Effective shared storage limit for a family: the plan default, raised by the
 * highest admin-set limit on any of its members.
 */
export async function getFamilyStorageLimitMb(family: StorageFamily): Promise<number> {
  let limit = planStorageLimitMb(family.plan);
  const familyOverride = Number(family.storageLimitMb);
  if (Number.isFinite(familyOverride) && familyOverride > limit) limit = familyOverride;
  const memberIds = (family.members ?? [])
    .map((member) => member?.user)
    .filter(Boolean) as Types.ObjectId[];
  const conditions: Record<string, unknown>[] = [];
  if (family._id) conditions.push({ familyId: family._id });
  if (memberIds.length) conditions.push({ _id: { $in: memberIds } });
  if (!conditions.length) return limit;

  const members: any[] = await User.find({ $or: conditions, storageLimitMb: { $ne: null } })
    .select('storageLimitMb')
    .lean();
  for (const member of members) {
    const value = Number(member.storageLimitMb);
    if (Number.isFinite(value) && value > limit) limit = value;
  }
  return limit;
}

export type MediaUsageItem = {
  id: string;
  type: string;
  title: string;
  familyId: string;
  userId: string;
  sizeBytes: number;
  createdAt: string | null;
};

async function topMedia(
  model: any,
  type: string,
  titleExpression: unknown,
  sizeExpression: unknown,
  ownerField: string,
  limit: number,
): Promise<MediaUsageItem[]> {
  const rows: any[] = await model.aggregate([
    {
      $project: {
        title: titleExpression,
        familyId: '$family',
        userId: `$${ownerField}`,
        createdAt: 1,
        sizeBytes: sizeExpression,
      },
    },
    { $match: { sizeBytes: { $gt: 0 } } },
    { $sort: { sizeBytes: -1 } },
    { $limit: limit },
  ]);
  return rows.map((row) => ({
    id: String(row._id),
    type,
    title: String(row.title ?? ''),
    familyId: row.familyId ? String(row.familyId) : '',
    userId: row.userId ? String(row.userId) : '',
    sizeBytes: Math.round(Number(row.sizeBytes) || 0),
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
  }));
}

/** Largest single media containers across the platform (metadata only, never the data itself). */
export async function getLargestMedia(limit = 10): Promise<MediaUsageItem[]> {
  const results = await Promise.all([
    topMedia(Memory, 'memory', '$title', arrayStrBytes('$photos'), 'owner', limit),
    topMedia(LibraryPhoto, 'library', { $ifNull: ['$caption', 'Untitled photo'] }, strBytes('$photo'), 'createdBy', limit),
    topMedia(Album, 'album', '$title', albumBytes(), 'createdBy', limit),
    topMedia(LovedOne, 'loved-one', '$name', strBytes('$photo'), 'createdBy', limit),
    topMedia(Timeline, 'timeline', '$title', timelineBytes(), 'createdBy', limit),
    topMedia(Capsule, 'capsule', '$title', arrayStrBytes('$photos'), 'createdBy', limit),
    topMedia(ChatMessage, 'chat', { $ifNull: ['$senderName', 'Chat photo'] }, strBytes('$media'), 'sender', limit),
    topMedia(VoiceNote, 'voice', '$title', strBytes('$audio'), 'owner', limit),
    topMedia(MediaAsset, 'media', { $ifNull: ['$filename', 'Media file'] }, { $ifNull: ['$bytes', 0] }, 'owner', limit),
  ]);
  return results
    .flat()
    .filter((item) => item.sizeBytes > 0)
    .sort((a, b) => b.sizeBytes - a.sizeBytes)
    .slice(0, limit);
}

export class StorageLimitError extends Error {
  status = 413;
  constructor(message: string) {
    super(message);
    this.name = 'StorageLimitError';
  }
}

export async function assertFamilyStorageAvailable(
  family: StorageFamily & { _id: unknown },
  addedBytes: number,
): Promise<void> {
  if (!Number.isFinite(addedBytes) || addedBytes <= 0) return;
  const [usedBytes, limitMb] = await Promise.all([
    getFamilyStorageBytes(family._id),
    getFamilyStorageLimitMb(family),
  ]);
  const limitBytes = limitMb * MB;
  if (usedBytes + addedBytes <= limitBytes) return;
  const remainingMb = Math.max(0, (limitBytes - usedBytes) / MB);
  throw new StorageLimitError(
    `Storage limit reached. Your family has ${formatStorageAmount(remainingMb)} left of its ${formatStorageAmount(limitMb)} shared storage. Remove some photos or ask an administrator to increase the limit.`,
  );
}
