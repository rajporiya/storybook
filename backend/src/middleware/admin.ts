import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AdminUser } from '../models/AdminUser.js';
import { getSetting } from '../services/settings.js';
import { requestIp } from '../services/security.js';

declare global {
  namespace Express {
    interface Request {
      adminEmail?: string;
      adminName?: string;
      adminRole?: string;
      adminId?: string;
      adminPermissions?: Record<string, string>;
    }
  }
}

type AdminToken = {
  role?: string;
  email?: string;
  name?: string;
  adminRole?: string;
  adminId?: string;
};

export const ADMIN_ROLE_LABELS: Record<string, string> = {
  super: 'Super admin',
  support: 'Support',
  moderator: 'Moderator',
  finance: 'Finance',
};

export const ADMIN_MODULES = [
  'overview',
  'families',
  'users',
  'memories',
  'loved-ones',
  'albums',
  'timelines',
  'capsules',
  'library',
  'questions',
  'payments',
  'billing',
  'coupons',
  'invoices',
  'subscriptions',
  'books',
  'storage',
  'media',
  'audit-log',
  'analytics',
  'moderation',
  'reports',
  'stories',
  'operations',
  'ops',
  'flags',
  'announcements',
  'campaigns',
  'admins',
  'copilot',
  'pipeline',
  'compliance',
  'print-orders',
  'reportsched',
  'localisation',
  'security',
  'jobs',
  'search',
];

/** Path prefixes each built-in role may use when no custom permissions are set. */
const ROLE_PREFIXES: Record<string, string[]> = {
  super: ['*'],
  support: ['/overview', '/users', '/families', '/storage', '/media', '/audit-log', '/books', '/ops', '/announcements', '/flags', '/copilot', '/search', '/pipeline', '/compliance', '/print-orders', '/security', '/jobs', '/campaigns', '/segments', '/moderation', '/reports', '/data-requests', '/appeals', '/reportsched', '/localisation', '/sessions', '/me'],
  moderator: ['/overview', '/reports', '/stories', '/moderation', '/appeals', '/flags', '/ops', '/announcements', '/copilot', '/search', '/security', '/jobs', '/data-requests'],
  finance: ['/overview', '/payments', '/billing', '/coupons', '/invoices', '/subscriptions', '/ops', '/audit-log', '/copilot', '/search', '/segments', '/campaigns', '/print-orders', '/reportsched', '/security', '/jobs'],
};

export function canRoleAccess(role: string | undefined, path: string): boolean {
  if (!role) return false;
  if (role === 'super') return true;
  if (path === '/me' || path.startsWith('/me/') || path === '/logout') return true;
  const prefixes = ROLE_PREFIXES[role];
  if (!prefixes) return false;
  const clean = `/${path.split('?')[0].split('/').filter(Boolean)[0] ?? ''}`;
  return prefixes.some((prefix) => prefix === '*' || clean === prefix || clean.startsWith(`${prefix}/`));
}

function moduleOf(path: string) {
  const clean = path.split('?')[0].split('/').filter(Boolean)[0] ?? '';
  return clean;
}

function permissionAllows(permissions: Record<string, string>, method: string, path: string): boolean {
  const moduleKey = moduleOf(path);
  const all = permissions.all;
  if (all === 'edit') return true;
  const level = permissions[moduleKey] ?? (all === 'view' ? 'view' : '');
  if (!level) return false;
  if (level === 'edit') return true;
  return method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Administrator sign-in required' });
    return;
  }

  try {
    const decoded = jwt.verify(header.slice(7), env.jwtSecret) as AdminToken;
    if (decoded.role !== 'admin') {
      res.status(403).json({ error: 'This account does not have administrator access' });
      return;
    }
    req.adminEmail = decoded.email ?? env.adminEmail;
    req.adminName = decoded.name ?? env.adminName;

    let role = 'super';
    let permissions: Record<string, string> = {};
    if (decoded.adminId) {
      const account = await AdminUser.findById(decoded.adminId).lean();
      if (!account || !(account as any).active) {
        res.status(401).json({ error: 'This administrator account is disabled. Please contact a super admin.' });
        return;
      }
      role = (account as any).role ?? 'super';
      permissions = Object.fromEntries(((account as any).permissions ?? new Map()) as Map<string, string>);
      req.adminId = String((account as any)._id);
    }
    req.adminRole = role;
    req.adminPermissions = permissions;

    // Optional IP allowlist for the admin panel (set in Operations → Security).
    const security = await getSetting<{ ipAllowlist: string[] }>('admin_security', { ipAllowlist: [] });
    const allowlist = (security.ipAllowlist ?? []).map((item) => String(item).trim()).filter(Boolean);
    if (allowlist.length) {
      const ip = requestIp(req);
      if (!allowlist.includes(ip)) {
        res.status(403).json({ error: `Admin access is restricted. ${ip} is not on the allowlist.` });
        return;
      }
    }

    const path = String(req.path ?? '');
    const isSelfService = path === '/me' || path.startsWith('/me/') || path === '/logout';
    if (!isSelfService) {
      const hasCustom = Object.keys(permissions).length > 0;
      if (hasCustom) {
        const isSuper = role === 'super';
        if (!isSuper && !permissionAllows(permissions, req.method, path)) {
          res.status(403).json({ error: 'Your administrator permissions do not allow this action' });
          return;
        }
      } else if (!canRoleAccess(role, path)) {
        res.status(403).json({ error: 'Your administrator role does not allow this action' });
        return;
      }
    }
    next();
  } catch {
    res.status(401).json({ error: 'Your administrator session has expired. Please sign in again.' });
  }
}
