export const FREE_TRIAL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

type TrialUser = {
  createdAt?: Date | string | null;
  trialEndsAt?: Date | string | null;
};

type TrialFamily = { plan?: string | null };

export type TrialStatus = {
  isPremium: boolean;
  expired: boolean;
  endsAt: string;
  daysLeft: number;
};

export function getTrialEndsAt(user: TrialUser): Date {
  if (user.trialEndsAt) {
    const explicit = new Date(user.trialEndsAt);
    if (!Number.isNaN(explicit.getTime())) return explicit;
  }
  const created = user.createdAt ? new Date(user.createdAt) : new Date();
  const base = Number.isNaN(created.getTime()) ? new Date() : created;
  return new Date(base.getTime() + FREE_TRIAL_DAYS * DAY_MS);
}

export function getTrialStatus(user: TrialUser, family: TrialFamily | null | undefined): TrialStatus {
  const isPremium = family?.plan === 'premium';
  const endsAt = getTrialEndsAt(user);
  const now = Date.now();
  const expired = !isPremium && now >= endsAt.getTime();
  const daysLeft = isPremium ? 0 : Math.max(0, Math.ceil((endsAt.getTime() - now) / DAY_MS));
  return {
    isPremium,
    expired,
    endsAt: endsAt.toISOString(),
    daysLeft,
  };
}
