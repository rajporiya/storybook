import { Types } from 'mongoose';
import { Family } from '../models/Family.js';
import { User } from '../models/User.js';
import { Memory } from '../models/Memory.js';
import { Segment, type SegmentRules } from '../models/Segment.js';
import { getFamilyStorageMap, getFamilyStorageLimitMb, MB } from './storage.js';
import { isFamilyPremium } from './trial.js';

export const BUILTIN_AUDIENCES: Array<{ key: string; label: string; description: string }> = [
  { key: 'all', label: 'Everyone', description: 'All active family accounts' },
  { key: 'free', label: 'Free plan families', description: 'Families currently on the Free plan' },
  { key: 'premium', label: 'Premium families', description: 'Families on Premium (lifetime or active subscription)' },
  { key: 'trial_ending', label: 'Trial ending within 48 hours', description: 'Free accounts whose 7-day trial ends soon' },
  { key: 'trial_ends_week', label: 'Trial ends this week', description: 'Free accounts whose trial ends within 7 days' },
  { key: 'inactive_30d', label: 'Inactive for 30+ days', description: 'Members who have not been active in 30 days' },
  { key: 'storage_80', label: 'Storage over 80%', description: 'Families using at least 80% of their shared storage' },
];

export type AudienceMember = {
  userId: string;
  name: string;
  email: string;
  familyId: string;
  familyName: string;
  plan: string;
};

export function segmentRulesFromInput(rules: Record<string, unknown> | undefined): SegmentRules {
  const raw = rules ?? {};
  const clean: SegmentRules = {};
  if (raw.plan === 'free' || raw.plan === 'premium') clean.plan = raw.plan;
  const inactive = Number(raw.inactiveDays);
  if (Number.isFinite(inactive) && inactive > 0) clean.inactiveDays = Math.min(3650, Math.round(inactive));
  const storage = Number(raw.storagePctAtLeast);
  if (Number.isFinite(storage) && storage > 0) clean.storagePctAtLeast = Math.min(100, Math.round(storage));
  const trialDays = Number(raw.trialEndingDays);
  if (Number.isFinite(trialDays) && trialDays > 0) clean.trialEndingDays = Math.min(60, Math.round(trialDays));
  const signupDays = Number(raw.signedUpWithinDays);
  if (Number.isFinite(signupDays) && signupDays > 0) clean.signedUpWithinDays = Math.min(365, Math.round(signupDays));
  if (typeof raw.hasVoiceNotes === 'boolean') clean.hasVoiceNotes = raw.hasVoiceNotes;
  const minMembers = Number(raw.minMembers);
  if (Number.isFinite(minMembers) && minMembers > 0) clean.minMembers = Math.min(50, Math.round(minMembers));
  return clean;
}

/** Resolve an audience key ("all", "free", ... or "segment:<id>") into recipient members. */
export async function resolveAudience(audience: string, segmentId?: string | null): Promise<AudienceMember[]> {
  if (audience === 'segment' && segmentId) {
    const segment = await Segment.findById(segmentId).catch(() => null);
    if (!segment) return [];
    return resolveSegmentRules(segment.rules ?? {});
  }
  if (audience.startsWith('segment:')) {
    const segment = await Segment.findById(audience.slice('segment:'.length)).catch(() => null);
    if (!segment) return [];
    return resolveSegmentRules(segment.rules ?? {});
  }

  const families = await Family.find().lean();
  const familyIds = families.map((family) => family._id);
  const users = await User.find({ suspended: { $ne: true }, familyId: { $in: familyIds } })
    .select('name email familyId lastActiveAt createdAt trialEndsAt')
    .lean();
  const familyById = new Map(families.map((family) => [String(family._id), family]));
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  let selected: any[] = users as any[];

  if (audience === 'free') {
    selected = selected.filter((user) => !isFamilyPremium(familyById.get(String(user.familyId))));
  } else if (audience === 'premium') {
    selected = selected.filter((user) => isFamilyPremium(familyById.get(String(user.familyId))));
  } else if (audience === 'trial_ending') {
    selected = selected.filter((user) => {
      if (isFamilyPremium(familyById.get(String(user.familyId)))) return false;
      const ends = new Date(user.trialEndsAt ?? user.createdAt).getTime();
      return ends >= now && ends <= now + 2 * DAY;
    });
  } else if (audience === 'trial_ends_week') {
    selected = selected.filter((user) => {
      if (isFamilyPremium(familyById.get(String(user.familyId)))) return false;
      const ends = new Date(user.trialEndsAt ?? user.createdAt).getTime();
      return ends >= now && ends <= now + 7 * DAY;
    });
  } else if (audience === 'inactive_30d') {
    selected = selected.filter((user) => {
      if (isFamilyPremium(familyById.get(String(user.familyId)))) return false;
      const last = user.lastActiveAt ? new Date(user.lastActiveAt).getTime() : new Date(user.createdAt).getTime();
      return now - last >= 30 * DAY;
    });
  } else if (audience === 'storage_80') {
    const storage = await getFamilyStorageMap(familyIds);
    const fullIds = new Set<string>();
    for (const family of families as any[]) {
      const used = storage.get(String(family._id)) ?? 0;
      const limit = (await getFamilyStorageLimitMb(family as any)) * MB;
      if (limit > 0 && used / limit >= 0.8) fullIds.add(String(family._id));
    }
    selected = selected.filter((user) => fullIds.has(String(user.familyId)));
  }

  return dedupeByEmail(selected.map((user) => toRecipient(user, familyById.get(String(user.familyId)))));
}

export async function resolveSegmentRules(rules: SegmentRules): Promise<AudienceMember[]> {
  const families = await Family.find().lean();
  const familyIds = families.map((family) => family._id);
  const [users, storage, memoryOwners, voiceOwners] = await Promise.all([
    User.find({ suspended: { $ne: true }, familyId: { $in: familyIds } })
      .select('name email familyId lastActiveAt createdAt trialEndsAt')
      .lean(),
    getFamilyStorageMap(familyIds),
    Memory.distinct('owner'),
    (await import('../models/VoiceNote.js')).VoiceNote.distinct('owner'),
  ]);
  const familyById = new Map(families.map((family) => [String(family._id), family]));
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const memoryOwnersSet = new Set(memoryOwners.map(String));
  const voiceOwnersSet = new Set(voiceOwners.map(String));
  const membersByFamily = new Map<string, any[]>();
  for (const user of users as any[]) {
    const key = String(user.familyId);
    const list = membersByFamily.get(key) ?? [];
    list.push(user);
    membersByFamily.set(key, list);
  }

  const matchingFamilies = new Set<string>();
  for (const family of families as any[]) {
    const id = String(family._id);
    const members = membersByFamily.get(id) ?? [];
    const premium = isFamilyPremium(family);
    if (rules.plan === 'free' && premium) continue;
    if (rules.plan === 'premium' && !premium) continue;
    if (rules.minMembers && members.length < rules.minMembers) continue;
    if (rules.storagePctAtLeast) {
      const used = storage.get(id) ?? 0;
      const limit = (await getFamilyStorageLimitMb(family)) * MB;
      if (!limit || (used / limit) * 100 < rules.storagePctAtLeast) continue;
    }
    if (rules.signedUpWithinDays) {
      const created = new Date(family.createdAt).getTime();
      if (now - created > rules.signedUpWithinDays * DAY) continue;
    }
    if (rules.trialEndingDays) {
      if (premium) continue;
      const soonest = Math.min(
        ...members.map((member) => new Date(member.trialEndsAt ?? member.createdAt).getTime()),
        Number.POSITIVE_INFINITY,
      );
      const endsInDays = (soonest - now) / DAY;
      if (!Number.isFinite(endsInDays) || endsInDays < 0 || endsInDays > rules.trialEndingDays) continue;
    }
    if (rules.inactiveDays) {
      const lastFamilyActivity = Math.max(
        ...members.map((member) => (member.lastActiveAt ? new Date(member.lastActiveAt).getTime() : new Date(member.createdAt).getTime())),
        0,
      );
      if (now - lastFamilyActivity < rules.inactiveDays * DAY) continue;
    }
    if (rules.hasVoiceNotes === true) {
      if (!members.some((member) => voiceOwnersSet.has(String(member._id)))) continue;
    }
    if (rules.hasVoiceNotes === false && rules.plan === 'premium') {
      // Nothing to filter specially; paid families without voice notes are still matched.
    }
    matchingFamilies.add(id);
  }

  // A user matches when their family matches the family-level rules; individual checks keep the same logic.
  const selected = (users as any[]).filter((user) => matchingFamilies.has(String(user.familyId)));
  void memoryOwnersSet;
  return dedupeByEmail(selected.map((user) => toRecipient(user, familyById.get(String(user.familyId)))));
}

function toRecipient(user: any, family: any): AudienceMember {
  return {
    userId: String(user._id),
    name: user.name ?? '',
    email: String(user.email ?? '').toLowerCase(),
    familyId: family ? String(family._id) : '',
    familyName: family?.name ?? '',
    plan: family?.plan ?? 'free',
  };
}

function dedupeByEmail(list: AudienceMember[]): AudienceMember[] {
  const seen = new Map<string, AudienceMember>();
  for (const item of list) {
    if (!item.email) continue;
    if (!seen.has(item.email)) seen.set(item.email, item);
  }
  return [...seen.values()];
}

export async function audienceCount(audience: string, segmentId?: string | null) {
  const members = await resolveAudience(audience, segmentId);
  const families = new Set(members.map((member) => member.familyId).filter((id) => Types.ObjectId.isValid(id)));
  return { members: members.length, families: families.size };
}
