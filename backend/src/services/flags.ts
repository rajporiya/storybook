import crypto from 'node:crypto';
import { FeatureFlag, type IFeatureFlag } from '../models/FeatureFlag.js';

type FlagFamily = {
  _id?: unknown;
  plan?: string | null;
  flags?: Map<string, boolean> | Record<string, boolean> | null;
};

/** Deterministic bucket 0–99 for a family + flag key (so rollouts are stable). */
export function rolloutBucket(familyId: string, key: string): number {
  const hash = crypto.createHash('sha256').update(`${familyId}:${key}`).digest();
  return hash.readUInt32BE(0) % 100;
}

export function evaluateFlag(flag: Partial<IFeatureFlag> & { key: string }, family?: FlagFamily | null): boolean {
  if (!family) return Boolean(flag.enabled);
  const familyId = String(family._id ?? '');
  const overrides = family.flags;
  const override = overrides instanceof Map ? overrides.get(flag.key) : (overrides as Record<string, boolean> | undefined)?.[flag.key];
  if (override === true) return true;

  if (!flag.enabled && !(flag.rolloutPercent && flag.rolloutPercent > 0) && !(flag.familyIds?.length) && !(flag.plans?.length)) {
    return false;
  }
  if (flag.plans?.length && !flag.plans.includes(String(family.plan ?? 'free'))) {
    // Still allow an explicit family target even if the plan does not match.
    if (!(flag.familyIds ?? []).includes(familyId)) return false;
  }
  if (flag.enabled) return true;
  if ((flag.familyIds ?? []).includes(familyId)) return true;
  if (flag.rolloutPercent && flag.rolloutPercent > 0 && familyId) {
    return rolloutBucket(familyId, flag.key) < flag.rolloutPercent;
  }
  return false;
}

export async function effectiveFlagsForFamily(family: FlagFamily | null | undefined): Promise<Record<string, boolean>> {
  const flags = await FeatureFlag.find().lean();
  const result: Record<string, boolean> = {};
  for (const flag of flags as any[]) result[flag.key] = evaluateFlag(flag, family ?? null);
  const overrides = family?.flags;
  if (overrides instanceof Map) {
    for (const [key, value] of overrides.entries()) result[key] = Boolean(value);
  } else if (overrides && typeof overrides === 'object') {
    for (const [key, value] of Object.entries(overrides)) result[key] = Boolean(value);
  }
  return result;
}
