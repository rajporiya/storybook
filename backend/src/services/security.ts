import crypto from 'node:crypto';
import type { Request } from 'express';
import { LoginEvent } from '../models/LoginEvent.js';
import { SecurityAlert } from '../models/SecurityAlert.js';
import { UserSession } from '../models/UserSession.js';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { Memory } from '../models/Memory.js';
import { VoiceNote } from '../models/VoiceNote.js';
import { Report } from '../models/Report.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { getFamilyStorageLimitMb, getFamilyStorageMap, MB } from './storage.js';
import { isFamilyPremium } from './trial.js';

export function requestIp(req: Request): string {
  const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim();
  return forwarded || req.socket?.remoteAddress || req.ip || 'unknown';
}

export function requestAgent(req: Request): string {
  return String(req.headers['user-agent'] ?? '').slice(0, 280);
}

export async function logLoginEvent(input: {
  req: Request;
  email?: string;
  userId?: string | null;
  scope?: 'user' | 'admin';
  success: boolean;
  reason?: string;
}) {
  try {
    await LoginEvent.create({
      user: input.userId ?? null,
      email: (input.email ?? '').toLowerCase().slice(0, 160),
      scope: input.scope ?? 'user',
      success: input.success,
      reason: input.reason ?? '',
      ip: requestIp(input.req),
      userAgent: requestAgent(input.req),
    });
  } catch {
    // Login telemetry must never block sign-in.
  }
}

export async function raiseAlert(input: {
  type: string;
  severity?: 'info' | 'warning' | 'high';
  title: string;
  detail?: string;
  familyId?: string | null;
  userId?: string | null;
  ip?: string;
  email?: string;
  dedupeMinutes?: number;
}) {
  try {
    const since = new Date(Date.now() - (input.dedupeMinutes ?? 30) * 60 * 1000);
    const existing = await SecurityAlert.findOne({
      type: input.type,
      resolved: false,
      createdAt: { $gte: since },
      ...(input.userId ? { user: input.userId } : {}),
      ...(input.familyId ? { family: input.familyId } : {}),
      ...(input.email ? { email: input.email } : {}),
    });
    if (existing) return;
    await SecurityAlert.create({
      type: input.type,
      severity: input.severity ?? 'warning',
      title: input.title.slice(0, 200),
      detail: (input.detail ?? '').slice(0, 800),
      family: input.familyId ?? null,
      user: input.userId ?? null,
      ip: input.ip ?? '',
      email: (input.email ?? '').toLowerCase(),
    });
  } catch {
    // Alerting is best-effort.
  }
}

/** Raise an alert when the same email has many failed logins from the same IP in 15 minutes. */
export async function checkFailedLoginBurst(email: string, ip: string) {
  try {
    const since = new Date(Date.now() - 15 * 60 * 1000);
    const count = await LoginEvent.countDocuments({ email: email.toLowerCase(), success: false, ip, createdAt: { $gte: since } });
    if (count >= 5) {
      await raiseAlert({
        type: 'login_burst',
        severity: 'high',
        title: `Repeated failed logins for ${email}`,
        detail: `${count} failed attempts from ${ip} in the last 15 minutes.`,
        email,
        ip,
        dedupeMinutes: 60,
      });
    }
  } catch {
    // Ignore.
  }
}

export async function checkRapidSignups(ip: string) {
  try {
    const since = new Date(Date.now() - 60 * 60 * 1000);
    const count = await LoginEvent.countDocuments({ scope: 'user', success: true, reason: 'register', ip, createdAt: { $gte: since } });
    if (count >= 4) {
      await raiseAlert({
        type: 'rapid_signup',
        severity: 'warning',
        title: `Rapid signups from ${ip}`,
        detail: `${count} new accounts created from this address in the last hour.`,
        ip,
        dedupeMinutes: 60,
      });
    }
  } catch {
    // Ignore.
  }
}

export async function checkGuestSpam(kind: 'guest' | 'wall', ip: string) {
  await raiseAlert({
    type: `${kind}_spam`,
    severity: 'warning',
    title: `Possible ${kind === 'guest' ? 'guest-link' : 'event-wall'} spam from ${ip}`,
    detail: 'A public submission hit the rate limit. Guests from this address are being throttled.',
    ip,
    dedupeMinutes: 60,
  });
}

/* --------------------------------- sessions -------------------------------- */

export async function createSession(input: { userId: string; req: Request }): Promise<string> {
  const sid = crypto.randomBytes(16).toString('hex');
  try {
    await UserSession.create({
      user: input.userId,
      sid,
      userAgent: requestAgent(input.req),
      ip: requestIp(input.req),
      lastSeenAt: new Date(),
    });
  } catch {
    // Still allow login if session telemetry fails.
  }
  return sid;
}

export async function touchSession(sid: string) {
  void UserSession.updateOne({ sid, revokedAt: null }, { $set: { lastSeenAt: new Date() } }).catch(() => undefined);
}

export async function isSessionActive(sid: string): Promise<boolean> {
  try {
    const session = await UserSession.findOne({ sid }).select('revokedAt').lean();
    return Boolean(session && !session.revokedAt);
  } catch {
    return true;
  }
}

export async function revokeSession(sid: string) {
  await UserSession.updateOne({ sid }, { $set: { revokedAt: new Date() } }).catch(() => undefined);
}

export async function revokeAllUserSessions(userId: string) {
  await UserSession.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: new Date() } }).catch(() => undefined);
}

/* --------------------------------- risk ----------------------------------- */

export type FamilyRisk = {
  familyId: string;
  familyName: string;
  plan: string;
  score: number;
  reasons: string[];
  storagePct: number;
  members: number;
  lastActivity: string | null;
};

/** Heuristic churn/risk score per family (0–100) for the admin risk center. */
export async function computeFamilyRisks(limit = 30): Promise<FamilyRisk[]> {
  const families = await Family.find().sort({ createdAt: -1 }).limit(500).lean();
  const ids = families.map((family) => family._id);
  const [memoryStats, voiceStats, reportStats, storageMap, users] = await Promise.all([
    Memory.aggregate([
      { $match: { family: { $in: ids } } },
      { $group: { _id: '$family', count: { $sum: 1 }, last: { $max: '$createdAt' } } },
    ]),
    VoiceNote.aggregate([
      { $match: { family: { $in: ids } } },
      { $group: { _id: '$family', count: { $sum: 1 }, last: { $max: '$createdAt' } } },
    ]),
    Report.aggregate([
      { $match: { family: { $in: ids }, status: 'open' } },
      { $group: { _id: '$family', count: { $sum: 1 } } },
    ]),
    getFamilyStorageMap(ids),
    User.find({ familyId: { $in: ids } }).select('familyId lastActiveAt createdAt trialEndsAt suspended').lean(),
  ]);

  const memMap = new Map((memoryStats as any[]).map((row) => [String(row._id), row]));
  const voiceMap = new Map((voiceStats as any[]).map((row) => [String(row._id), row]));
  const reportMap = new Map((reportStats as any[]).map((row) => [String(row._id), row.count]));
  const usersByFamily = new Map<string, any[]>();
  for (const user of users as any[]) {
    const key = String(user.familyId);
    const list = usersByFamily.get(key) ?? [];
    list.push(user);
    usersByFamily.set(key, list);
  }

  const results: FamilyRisk[] = [];
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  for (const family of families as any[]) {
    const id = String(family._id);
    const members = usersByFamily.get(id) ?? [];
    const risks: string[] = [];
    let score = 0;
    const mem = memMap.get(id);
    const voice = voiceMap.get(id);
    const lastActivityMs = Math.max(
      mem?.last ? new Date(mem.last).getTime() : 0,
      voice?.last ? new Date(voice.last).getTime() : 0,
      ...members.map((member) => (member.lastActiveAt ? new Date(member.lastActiveAt).getTime() : new Date(member.createdAt).getTime())),
    );
    const daysInactive = lastActivityMs ? Math.floor((now - lastActivityMs) / DAY) : 999;

    if (!isFamilyPremium(family)) {
      const trialDaysLeft = Math.max(
        0,
        ...members.map((member) => Math.ceil(((member.trialEndsAt ? new Date(member.trialEndsAt).getTime() : 0) - now) / DAY)),
      );
      if (trialDaysLeft <= 2) {
        score += 25;
        risks.push(trialDaysLeft === 0 ? 'Trial expired' : `Trial ends in ${trialDaysLeft}d`);
      }
    }
    if (daysInactive >= 30) {
      score += 25;
      risks.push(`Inactive for ${daysInactive}d`);
    } else if (daysInactive >= 14) {
      score += 12;
      risks.push(`Inactive for ${daysInactive}d`);
    }
    if (!mem?.count) {
      score += 20;
      risks.push('No memories written');
    }
    if (members.length < 2) {
      score += 12;
      risks.push('Only one member');
    }
    if ((reportMap.get(id) ?? 0) > 0) {
      score += 15;
      risks.push('Open moderation report');
    }
    if (members.some((member) => member.suspended)) {
      score += 20;
      risks.push('Suspended member');
    }
    const planStatus = family.planStatus;
    if (planStatus === 'past_due' || planStatus === 'expired') {
      score += 25;
      risks.push(`Billing ${planStatus}`);
    }
    if (score < 20) continue;

    const usedBytes = storageMap.get(id) ?? 0;
    const limitBytes = (await getFamilyStorageLimitMb(family as any)) * MB;
    results.push({
      familyId: id,
      familyName: family.name,
      plan: family.plan,
      score: Math.min(100, score),
      reasons: risks,
      storagePct: limitBytes > 0 ? Math.round((usedBytes / limitBytes) * 100) : 0,
      members: members.length,
      lastActivity: lastActivityMs ? new Date(lastActivityMs).toISOString() : null,
    });
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

export async function recentLoginEvents(limit = 100, onlyFailed = false) {
  const query: Record<string, unknown> = {};
  if (onlyFailed) query.success = false;
  return LoginEvent.find(query).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function mediaTotalsByFamily() {
  return MediaAsset.aggregate([
    { $match: { family: { $ne: null } } },
    { $group: { _id: '$family', count: { $sum: 1 }, bytes: { $sum: '$bytes' } } },
  ]);
}
