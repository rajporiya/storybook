import type { NextFunction, Request, Response } from 'express';
import { AuditLog } from '../models/AuditLog.js';
import { Family } from '../models/Family.js';
import { User } from '../models/User.js';
import { Memory } from '../models/Memory.js';
import { LovedOne } from '../models/LovedOne.js';
import { Album } from '../models/Album.js';
import { Timeline } from '../models/Timeline.js';
import { Capsule } from '../models/Capsule.js';
import { LibraryPhoto } from '../models/LibraryPhoto.js';
import { FamilyQuestion } from '../models/FamilyQuestion.js';
import { Book } from '../models/Book.js';
import { Coupon } from '../models/Coupon.js';
import { Announcement } from '../models/Announcement.js';
import { FeatureFlag } from '../models/FeatureFlag.js';
import { AdminUser } from '../models/AdminUser.js';
import { PrintOrder } from '../models/PrintOrder.js';
import { Segment } from '../models/Segment.js';
import { NotificationCampaign } from '../models/NotificationCampaign.js';
import { Task } from '../models/Task.js';
import { Appeal } from '../models/Appeal.js';
import { Report } from '../models/Report.js';
import { PublicStory } from '../models/PublicStory.js';
import { DataRequest } from '../models/DataRequest.js';

export type AuditAdmin = { email?: string; name?: string };

export type AuditEntry = {
  action: string;
  entityType: string;
  entityId?: string;
  label?: string;
  details?: Record<string, unknown>;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  method?: string;
  path?: string;
  statusCode?: number;
};

const ENTITY_BY_SEGMENT: Record<string, string> = {
  families: 'family',
  users: 'user',
  memories: 'memory',
  'loved-ones': 'loved-one',
  albums: 'album',
  timelines: 'timeline',
  capsules: 'capsule',
  library: 'photo',
  questions: 'question',
  books: 'book',
  coupons: 'coupon',
  announcements: 'announcement',
  flags: 'feature-flag',
  admins: 'admin',
  'print-orders': 'print-order',
  segments: 'segment',
  campaigns: 'campaign',
  tasks: 'task',
  appeals: 'appeal',
  reports: 'report',
  stories: 'story',
  'data-requests': 'data-request',
};

const SNAPSHOT_MODELS: Record<string, any> = {
  families: Family,
  users: User,
  memories: Memory,
  'loved-ones': LovedOne,
  albums: Album,
  timelines: Timeline,
  capsules: Capsule,
  library: LibraryPhoto,
  questions: FamilyQuestion,
  books: Book,
  coupons: Coupon,
  announcements: Announcement,
  flags: FeatureFlag,
  admins: AdminUser,
  'print-orders': PrintOrder,
  segments: Segment,
  campaigns: NotificationCampaign,
  tasks: Task,
  appeals: Appeal,
  reports: Report,
  stories: PublicStory,
  'data-requests': DataRequest,
};

const SAFE_DETAIL_KEYS = [
  'name',
  'email',
  'plan',
  'inviteCode',
  'ownerId',
  'familyId',
  'familyRole',
  'onboardingCompleted',
  'storageLimitMb',
  'suspended',
  'title',
  'subtitle',
  'groupBy',
  'useAi',
  'includeQuestions',
  'includeLovedOnes',
  'relationship',
  'source',
  'question',
  'chapter',
  'askedTo',
  'folder',
  'caption',
  'shared',
  'openAt',
  'status',
  'active',
  'enabled',
  'role',
  'code',
  'percentOff',
  'audience',
  'frequency',
  'product',
  'quantity',
  'amount',
  'trackingNumber',
  'type',
];

function safeDetails(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object') return {};
  const source = body as Record<string, unknown>;
  const details: Record<string, unknown> = {};
  for (const key of SAFE_DETAIL_KEYS) {
    const value = source[key];
    if (value === undefined) continue;
    if (typeof value === 'string') details[key] = value.slice(0, 160);
    else if (typeof value === 'number' || typeof value === 'boolean' || value === null) details[key] = value;
  }
  if (Array.isArray(source.photos)) details.photoCount = source.photos.length;
  if (typeof source.photo === 'string') details.hasPhoto = Boolean(source.photo);
  if (Array.isArray(source.events)) details.eventCount = source.events.length;
  if (typeof source.body === 'string') details.textLength = source.body.length;
  return details;
}

function pickScalars(doc: Record<string, unknown> | null, depth = 0): Record<string, unknown> | null {
  if (!doc) return null;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(doc)) {
    if (['__v', 'passwordHash', 'twoFactorSecret', 'recoveryCodes', 'photos', 'embedding', 'sections', 'profile'].includes(key)) continue;
    if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) {
      out[key] = typeof value === 'string' && value.length > 200 ? `${value.slice(0, 200)}…` : value;
    } else if (value instanceof Date) {
      out[key] = value.toISOString();
    } else if (depth < 1 && value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Map)) {
      const nested = pickScalars(value as Record<string, unknown>, depth + 1);
      if (nested && Object.keys(nested).length) out[key] = nested;
    }
  }
  return out;
}

function labelFor(body: unknown): string {
  if (!body || typeof body !== 'object') return '';
  const source = body as Record<string, unknown>;
  for (const key of ['name', 'title', 'email', 'prompt', 'caption', 'orderId', 'question', 'code']) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 160);
  }
  return '';
}

export async function recordAudit(admin: AuditAdmin, entry: AuditEntry): Promise<void> {
  try {
    await AuditLog.create({
      adminEmail: admin.email || 'system',
      adminName: admin.name || 'Administrator',
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? '',
      label: entry.label ?? '',
      details: entry.details ?? {},
      before: entry.before ?? null,
      after: entry.after ?? null,
      method: entry.method ?? '',
      path: entry.path ?? '',
      statusCode: entry.statusCode ?? 200,
    });
  } catch (error) {
    console.warn('Could not write audit log entry:', error);
  }
}

function actionFor(method: string, segments: string[], body: any): string {
  const leaf = segments[segments.length - 1] ?? '';
  if (leaf === 'impersonate') return 'impersonate';
  if (leaf === 'force-logout') return 'force_logout';
  if (leaf === 'suspend') return body?.suspended === false ? 'unsuspend' : 'suspend';
  if (leaf === 'rebuild') return 'rebuild';
  if (leaf === 'share') return 'share';
  if (leaf === 'answer') return 'answer';
  if (leaf === 'refund') return 'refund';
  if (leaf === 'reset-password') return 'reset_password';
  if (leaf === 'trial') return 'extend_trial';
  if (leaf === 'notes') return 'support_note';
  if (leaf === 'approve') return 'approve';
  if (leaf === 'reject') return 'reject';
  if (leaf === 'replay') return 'replay';
  if (segments[0] === 'users' && method === 'PATCH' && segments.length === 2) {
    const keys = body && typeof body === 'object' ? Object.keys(body) : [];
    if (keys.length === 1 && keys[0] === 'storageLimitMb') return 'update_storage';
  }
  if (method === 'POST') return 'create';
  if (method === 'PATCH' || method === 'PUT') return 'update';
  if (method === 'DELETE') return 'delete';
  return method.toLowerCase();
}

/**
 * Automatically writes an audit entry for every successful admin mutation,
 * including a compact before/after snapshot for PATCH/PUT/DELETE so the audit
 * log can show a field-by-field diff.
 */
export async function adminAuditMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const mutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
  const skipped = req.path === '/login' || req.path === '/logout' || req.path.startsWith('/notifications');
  if (!mutating || skipped) {
    next();
    return;
  }

  const body = req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body) ? req.body : {};
  const segments = req.path.split('/').filter(Boolean);
  const idSegment = segments.find((segment) => /^[a-f0-9]{24}$/i.test(segment));
  let before: Record<string, unknown> | null = null;
  const model = SNAPSHOT_MODELS[segments[0] ?? ''];
  if (model && idSegment && ['PATCH', 'PUT', 'DELETE'].includes(req.method)) {
    try {
      const existing = await model.findById(idSegment).lean();
      before = pickScalars(existing as Record<string, unknown> | null);
    } catch {
      before = null;
    }
  }

  res.on('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) return;
    const after = ['PATCH', 'PUT', 'POST'].includes(req.method) ? safeDetails(body) : null;
    void recordAudit(
      { email: req.adminEmail, name: req.adminName },
      {
        action: actionFor(req.method, segments, body),
        entityType: ENTITY_BY_SEGMENT[segments[0] ?? ''] ?? segments[0] ?? 'record',
        entityId: idSegment ?? '',
        label: labelFor(body),
        details: safeDetails(body),
        before,
        after: before || after ? after : null,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
      },
    );
  });

  next();
}
