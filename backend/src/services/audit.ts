import type { NextFunction, Request, Response } from 'express';
import { AuditLog } from '../models/AuditLog.js';

export type AuditAdmin = { email?: string; name?: string };

export type AuditEntry = {
  action: string;
  entityType: string;
  entityId?: string;
  label?: string;
  details?: Record<string, unknown>;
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

function labelFor(body: unknown): string {
  if (!body || typeof body !== 'object') return '';
  const source = body as Record<string, unknown>;
  for (const key of ['name', 'title', 'email', 'prompt', 'caption', 'orderId', 'question']) {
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
 * Automatically writes an audit entry for every successful admin mutation.
 * Register after requireAdmin so the administrator identity is available.
 */
export function adminAuditMiddleware(req: Request, res: Response, next: NextFunction): void {
  const mutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
  const skipped = req.path === '/login' || req.path === '/logout' || req.path.startsWith('/notifications');
  if (!mutating || skipped) {
    next();
    return;
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  res.on('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) return;
    const segments = req.path.split('/').filter(Boolean);
    const entityType = ENTITY_BY_SEGMENT[segments[0] ?? ''] ?? segments[0] ?? 'record';
    const idSegment = segments.find((segment) => /^[a-f0-9]{24}$/i.test(segment));
    void recordAudit(
      { email: req.adminEmail, name: req.adminName },
      {
        action: actionFor(req.method, segments, body),
        entityType,
        entityId: idSegment ?? '',
        label: labelFor(body),
        details: safeDetails(body),
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
      },
    );
  });

  next();
}
