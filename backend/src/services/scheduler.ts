import { Capsule } from '../models/Capsule.js';
import { Family } from '../models/Family.js';
import { LovedOne } from '../models/LovedOne.js';
import { Memory } from '../models/Memory.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { redis } from '../config/redis.js';
import {
  isEmailConfigured,
  sendBirthdayEmail,
  sendCapsuleEmail,
  sendDigestEmail,
  sendSubscriptionEmail,
} from './email.js';
import { createNotification } from './notifications.js';
import { getTrialStatus, isFamilyPremium } from './trial.js';
import { NotificationCampaign } from '../models/NotificationCampaign.js';
import { FeatureFlag } from '../models/FeatureFlag.js';
import { ScheduledReport } from '../models/ScheduledReport.js';
import { GuestContribution } from '../models/GuestContribution.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { AuditLog } from '../models/AuditLog.js';
import { LoginEvent } from '../models/LoginEvent.js';
import { enqueueJob } from './jobs.js';
import { getRetention } from './settings.js';
import { nextRunFor, runScheduledReport } from './reports.js';
import { deleteMediaAsset } from './media.js';

export const schedulerState = {
  lastRunAt: null as Date | null,
  lastRunSummary: {} as Record<string, number | string>,
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function parseMonthDay(value: string): { month: number; day: number } | null {
  if (!value) return null;
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(value);
  if (iso) return { month: Number(iso[2]), day: Number(iso[3]) };
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return { month: parsed.getMonth() + 1, day: parsed.getDate() };
}

async function familyRecipients(familyId: unknown) {
  const family = await Family.findById(familyId as any);
  if (!family) return null;
  const users = await User.find({
    _id: { $in: family.members.map((member) => member.user) },
  }).select('name email');
  return { family, users };
}

async function sendCapsuleNotifications() {
  const now = new Date();
  const since = new Date(now.getTime() - 7 * DAY);
  const capsules = await Capsule.find({ openAt: { $gt: since, $lte: now } });

  for (const capsule of capsules) {
    const recipients = await familyRecipients(capsule.family);
    if (!recipients) continue;

    for (const user of recipients.users) {
      const created = await createNotification({
        family: capsule.family,
        recipient: user._id,
        type: 'capsule_open',
        title: 'A time capsule is ready to open',
        body: capsule.title,
        link: '/dashboard/capsules',
        dedupeKey: `capsule:${capsule._id}:${user._id}`,
      });

      if (created && user.email) {
        await sendCapsuleEmail(user.email, {
          name: user.name,
          capsuleTitle: capsule.title,
          familyName: recipients.family.name,
          url: `${env.appUrl}/dashboard/capsules`,
        });
      }
    }
  }
}

async function sendBirthdayNotifications() {
  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const year = now.getFullYear();

  const lovedOnes = await LovedOne.find({ birthDate: { $exists: true, $ne: '' } });
  for (const person of lovedOnes) {
    const birthday = parseMonthDay(person.birthDate);
    if (!birthday || birthday.month !== month || birthday.day !== day) continue;

    const recipients = await familyRecipients(person.family);
    if (!recipients) continue;

    for (const user of recipients.users) {
      const created = await createNotification({
        family: person.family,
        recipient: user._id,
        type: 'birthday',
        title: `Today is ${person.name}'s birthday`,
        body: person.relationship ? `A day to remember · ${person.relationship}` : 'A day to remember',
        link: '/dashboard/loved-ones',
        dedupeKey: `birthday:${person._id}:${user._id}:${year}`,
      });

      if (created && user.email) {
        await sendBirthdayEmail(user.email, {
          name: user.name,
          lovedOneName: person.name,
          relationship: person.relationship,
          familyName: recipients.family.name,
          url: `${env.appUrl}/dashboard/loved-ones`,
        });
      }
    }
  }
}

async function sendWeeklyDigests() {
  if (!env.digestEnabled || !isEmailConfigured()) return;

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  const users = await User.find({ digestOptIn: true }).select('name email familyId lastDigestAt');

  for (const user of users) {
    if (!user.email || !user.familyId) continue;
    if (user.lastDigestAt && now.getTime() - user.lastDigestAt.getTime() < 7 * DAY) continue;

    const family = await Family.findById(user.familyId);
    if (!family) continue;

    const memories = await Memory.find({ family: family._id, createdAt: { $gte: weekAgo } })
      .sort({ createdAt: -1 })
      .limit(8);

    if (!memories.length) {
      user.lastDigestAt = now;
      await user.save();
      continue;
    }

    const sent = await sendDigestEmail(user.email, {
      name: user.name,
      familyName: family.name,
      url: `${env.appUrl}/dashboard/memories`,
      memories: memories.map((memory) => ({
        title: memory.title,
        body: memory.body,
        authorName: memory.authorName,
        createdAt: memory.createdAt,
      })),
    });

    if (sent) {
      user.lastDigestAt = now;
      await user.save();
    }
  }
}

/** Downgrade families whose paid subscription period has lapsed. */
async function expireSubscriptions() {
  const now = new Date();
  const families = await Family.find({
    plan: 'premium',
    billingCycle: { $in: ['monthly', 'yearly'] },
    planRenewsAt: { $lt: now },
  }).limit(200);
  for (const family of families) {
    // Leave a small grace window in case a renewal webhook is still in flight.
    if (family.planRenewsAt && now.getTime() - family.planRenewsAt.getTime() < 6 * HOUR) continue;
    const previousRenewal = family.planRenewsAt ? family.planRenewsAt.getTime() : now.getTime();
    family.plan = 'free';
    family.planStatus = 'expired';
    family.billingCycle = null;
    family.planRenewsAt = null;
    family.razorpaySubscriptionId = '';
    await family.save();
    await Subscription.updateMany(
      { family: family._id, status: { $in: ['active', 'past_due', 'halted', 'cancelled'] }, currentEnd: { $lt: now } },
      { $set: { status: 'expired' } },
    );
    if (family.owner) {
      await createNotification({
        family: family._id,
        recipient: family.owner,
        type: 'subscription',
        title: 'Your Premium subscription has ended',
        body: `${family.name} is back on the Free plan. Renew anytime to unlock 100 GB and every Premium feature again.`,
        link: '/dashboard/settings',
        dedupeKey: `sub-expired:${family._id}:${previousRenewal}`,
      }).catch(() => undefined);
    }
  }
}

/** Nudge people whose 7-day trial ends within the next 48 hours. */
async function sendTrialEndingReminders() {
  const now = new Date();
  const soon = new Date(now.getTime() + 2 * DAY);
  const users = await User.find({
    trialEndsAt: { $gte: now, $lte: soon },
    suspended: { $ne: true },
  }).select('name email familyId trialEndsAt').limit(300);

  for (const user of users) {
    if (!user.email) continue;
    const family = user.familyId ? await Family.findById(user.familyId) : null;
    const trial = getTrialStatus(user, family);
    if (isFamilyPremium(family) || trial.expired) continue;
    const day = now.toISOString().slice(0, 10);
    const created = await createNotification({
      family: family?._id ?? user.familyId ?? user._id,
      recipient: user._id,
      type: 'subscription',
      title: 'Your free trial ends soon',
      body: `${trial.daysLeft === 0 ? 'Today is' : `${trial.daysLeft} day${trial.daysLeft === 1 ? '' : 's'} left of`} your StoryBook trial. Upgrade to keep adding memories.`,
      link: '/checkout',
      dedupeKey: `trial-ending:${user._id}:${day}`,
    });
    if (created) {
      await sendSubscriptionEmail(user.email, {
        name: user.name,
        familyName: family?.name ?? 'StoryBook',
        heading: 'Your free trial is ending soon',
        message: `Your StoryBook trial ends in ${trial.daysLeft} day${trial.daysLeft === 1 ? '' : 's'}. Upgrade to Premium to keep every memory, voice note and memory book your family has started.`,
        actionLabel: 'Continue with Premium',
        actionUrl: `${env.appUrl}/checkout`,
      }).catch(() => undefined);
    }
  }
}

/** "On this day" nudge for memories from earlier years. */
async function sendOnThisDayNotifications() {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const memories = await Memory.find({
    visibility: { $ne: 'private' },
    createdAt: { $lt: startOfYear },
    $expr: {
      $and: [
        { $eq: [{ $month: '$createdAt' }, now.getMonth() + 1] },
        { $eq: [{ $dayOfMonth: '$createdAt' }, now.getDate()] },
      ],
    },
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .select('family title createdAt');
  const seen = new Set<string>();
  const day = now.toISOString().slice(0, 10);
  for (const memory of memories) {
    const familyId = String(memory.family);
    if (seen.has(familyId)) continue;
    seen.add(familyId);
    const recipients = await familyRecipients(memory.family);
    if (!recipients) continue;
    for (const user of recipients.users) {
      await createNotification({
        family: memory.family,
        recipient: user._id,
        type: 'reminder',
        title: 'On this day in your family story',
        body: `${memory.createdAt.getFullYear()}: ${memory.title}`,
        link: '/dashboard/our-family',
        dedupeKey: `onthisday:${familyId}:${user._id}:${day}`,
      }).catch(() => undefined);
    }
  }
}

/** Enables feature flags whose scheduledAt time has arrived. */
async function applyScheduledFlags() {
  const now = new Date();
  const due = await FeatureFlag.find({ scheduledAt: { $lte: now }, enabled: false }).limit(50);
  for (const flag of due) {
    flag.enabled = true;
    flag.history.push({ at: now, by: 'scheduler', change: 'Enabled automatically at scheduled time' } as any);
    await flag.save();
  }
}

/** Runs scheduled campaigns and scheduled reports (turned into durable jobs). */
async function processScheduledMessaging() {
  const now = new Date();
  const campaigns = await NotificationCampaign.find({ status: 'scheduled', scheduledAt: { $lte: now } }).limit(20);
  for (const campaign of campaigns) {
    campaign.status = 'sending';
    await campaign.save();
    await enqueueJob('campaign', { campaignId: String(campaign._id) }, { label: `Campaign: ${campaign.name}`, maxAttempts: 1 });
  }
  const reports = await ScheduledReport.find({
    active: true,
    $or: [{ nextRunAt: { $lte: now } }, { nextRunAt: null }],
  }).limit(20);
  for (const report of reports) {
    if (!report.nextRunAt) {
      // First run: schedule the next slot rather than blasting immediately.
      report.nextRunAt = nextRunFor(report.frequency, now);
      await report.save();
      continue;
    }
    await enqueueJob('report', { reportId: String(report._id) }, { label: `Report: ${report.name}`, maxAttempts: 2 });
    report.nextRunAt = nextRunFor(report.frequency, now);
    await report.save();
  }
}

/** Applies retention rules configured in the admin compliance center. */
async function applyRetention() {
  const retention = await getRetention();
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const summary: Record<string, number> = {};
  if (retention.auditLogDays > 0) {
    const result = await AuditLog.deleteMany({ createdAt: { $lt: new Date(now - retention.auditLogDays * DAY) } });
    summary.auditLogs = result.deletedCount ?? 0;
  }
  if (retention.loginEventsDays > 0) {
    const result = await LoginEvent.deleteMany({ createdAt: { $lt: new Date(now - retention.loginEventsDays * DAY) } });
    summary.loginEvents = result.deletedCount ?? 0;
  }
  for (const [field, days, status] of [
    ['pendingGuestMediaDays', retention.pendingGuestMediaDays, 'pending'],
    ['rejectedContributionsDays', retention.rejectedContributionsDays, 'rejected'],
  ] as const) {
    if (!days) continue;
    const cutoff = new Date(now - days * DAY);
    const items = await GuestContribution.find({ status, createdAt: { $lt: cutoff }, $or: [{ audio: { $ne: '' } }, { photos: { $ne: [] } }] }).limit(300);
    for (const item of items) {
      for (const url of [item.audio, ...(item.photos ?? [])]) {
        const match = /^\/api\/media\/([a-f0-9]{24})$/i.exec(String(url ?? ''));
        if (!match) continue;
        const asset = await MediaAsset.findById(match[1]);
        if (asset) await deleteMediaAsset(asset).catch(() => undefined);
      }
      item.audio = '';
      item.photos = [];
      await item.save();
      summary[field] = (summary[field] ?? 0) + 1;
    }
  }
  return summary;
}

async function runDueChecks() {
  const lockKey = 'storybook:notifications:due-checks';
  const run = async () => {
    await sendCapsuleNotifications();
    await sendBirthdayNotifications();
    await sendWeeklyDigests();
    await expireSubscriptions();
    await sendTrialEndingReminders();
    await sendOnThisDayNotifications();
    await applyScheduledFlags();
    await processScheduledMessaging();
    const retentionSummary = await applyRetention();
    schedulerState.lastRunAt = new Date();
    schedulerState.lastRunSummary = { ...retentionSummary };
  };
  try {
    if (redis.status === 'ready') {
      const acquired = await redis.set(lockKey, '1', 'EX', 55 * 60, 'NX');
      if (!acquired) return;
      try {
        await run();
      } finally {
        await redis.del(lockKey).catch(() => {});
      }
      return;
    }
    await run();
  } catch (error) {
    console.warn('Notification scheduler error:', error);
  }
}

let started = false;

export function startScheduler() {
  if (started) return;
  started = true;

  setTimeout(() => {
    void runDueChecks();
  }, 15_000);

  setInterval(() => {
    void runDueChecks();
  }, HOUR);

  console.log('Notification scheduler started');
}
