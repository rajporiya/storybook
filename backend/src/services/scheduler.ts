import { Capsule } from '../models/Capsule.js';
import { Family } from '../models/Family.js';
import { LovedOne } from '../models/LovedOne.js';
import { Memory } from '../models/Memory.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { redis } from '../config/redis.js';
import {
  isEmailConfigured,
  sendBirthdayEmail,
  sendCapsuleEmail,
  sendDigestEmail,
} from './email.js';
import { createNotification } from './notifications.js';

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

async function runDueChecks() {
  try {
    const lockKey = 'storybook:notifications:due-checks';
    if (redis.status === 'ready') {
      const acquired = await redis.set(lockKey, '1', 'EX', 55 * 60, 'NX');
      if (!acquired) return;
      try {
        await sendCapsuleNotifications();
        await sendBirthdayNotifications();
        await sendWeeklyDigests();
      } finally {
        await redis.del(lockKey).catch(() => {});
      }
      return;
    }

    await sendCapsuleNotifications();
    await sendBirthdayNotifications();
    await sendWeeklyDigests();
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
