import { Setting } from '../models/Setting.js';

const cache = new Map<string, { value: Record<string, unknown>; at: number }>();
const TTL_MS = 15_000;

export async function getSetting<T extends Record<string, unknown>>(key: string, fallback: T): Promise<T> {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < TTL_MS) return { ...fallback, ...(cached.value as T) };
  try {
    const doc = await Setting.findOne({ key }).lean();
    const value = (doc?.value as T) ?? fallback;
    cache.set(key, { value, at: Date.now() });
    return { ...fallback, ...value };
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: Record<string, unknown>, by = '') {
  const saved = await Setting.findOneAndUpdate(
    { key },
    { $set: { value, updatedBy: by } },
    { upsert: true, new: true },
  );
  cache.delete(key);
  return saved;
}

export function clearSettingCache(key?: string) {
  if (key) cache.delete(key);
  else cache.clear();
}

export type MaintenanceState = { enabled: boolean; message: string };

export async function getMaintenance(): Promise<MaintenanceState> {
  const value = await getSetting<MaintenanceState>('maintenance', { enabled: false, message: '' });
  return { enabled: Boolean(value.enabled), message: String(value.message || '') };
}

export type RetentionState = {
  pendingGuestMediaDays: number;
  rejectedContributionsDays: number;
  auditLogDays: number;
  loginEventsDays: number;
};

export async function getRetention(): Promise<RetentionState> {
  const value = await getSetting<RetentionState>('retention', {
    pendingGuestMediaDays: 0,
    rejectedContributionsDays: 0,
    auditLogDays: 0,
    loginEventsDays: 0,
  });
  return {
    pendingGuestMediaDays: Number(value.pendingGuestMediaDays) || 0,
    rejectedContributionsDays: Number(value.rejectedContributionsDays) || 0,
    auditLogDays: Number(value.auditLogDays) || 0,
    loginEventsDays: Number(value.loginEventsDays) || 0,
  };
}

export type GuestPolicy = {
  maxPhotosPerSubmission: number;
  maxAudioSeconds: number;
  blockLinks: boolean;
  requireApproval: boolean;
  blockedTerms: string[];
};

export async function getGuestPolicy(): Promise<GuestPolicy> {
  const value = await getSetting<Partial<GuestPolicy>>('guest_policy', {});
  return {
    maxPhotosPerSubmission: Math.min(12, Math.max(1, Number(value.maxPhotosPerSubmission) || 6)),
    maxAudioSeconds: Math.min(600, Math.max(15, Number(value.maxAudioSeconds) || 180)),
    blockLinks: value.blockLinks !== false,
    requireApproval: value.requireApproval !== false,
    blockedTerms: Array.isArray(value.blockedTerms) ? value.blockedTerms.map(String).filter(Boolean).slice(0, 100) : [],
  };
}

export function textViolatesPolicy(text: string, policy: GuestPolicy): string {
  const raw = String(text ?? '');
  const lower = raw.toLowerCase();
  for (const term of policy.blockedTerms) {
    if (term && lower.includes(term.toLowerCase())) return 'This text contains a phrase the family does not allow.';
  }
  if (policy.blockLinks && /(https?:\/\/|www\.)/i.test(raw)) {
    return 'Links are not allowed in guest submissions.';
  }
  return '';
}
