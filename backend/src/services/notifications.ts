import { Notification, type NotificationType } from '../models/Notification.js';
import { publishToUser } from './events.js';
import { emitToUser } from './realtime.js';
import { sendPushToUser } from './webpush.js';

function deliverRealtime(notification: any) {
  const userId = String(notification.recipient);
  const payload = serializeNotification(notification);
  publishToUser(userId, 'notification', payload);
  emitToUser(userId, 'notification', payload);
  void sendPushToUser(userId, {
    title: payload.title,
    body: payload.body,
    link: payload.link,
    tag: `storybook-${payload.type}`,
  }).catch(() => undefined);
}

export type CreateNotificationInput = {
  family: unknown;
  recipient: unknown;
  actor?: unknown;
  actorName?: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
  dedupeKey?: string;
};

export type FamilyLike = {
  _id: unknown;
  members: { user: unknown }[];
};

export function serializeNotification(notification: any) {
  return {
    id: String(notification._id),
    type: notification.type,
    title: notification.title,
    body: notification.body ?? '',
    link: notification.link ?? '/dashboard/our-family',
    read: Boolean(notification.read),
    actorName: notification.actorName ?? '',
    createdAt: notification.createdAt,
  };
}

export async function createNotification(input: CreateNotificationInput): Promise<boolean> {
  const doc: Record<string, unknown> = {
    family: input.family,
    recipient: input.recipient,
    actor: input.actor ?? null,
    actorName: input.actorName ?? '',
    type: input.type,
    title: input.title.slice(0, 200),
    body: (input.body ?? '').slice(0, 600),
    link: input.link ?? '/dashboard/our-family',
    read: false,
    readAt: null,
    createdAt: new Date(),
  };
  if (input.dedupeKey) doc.dedupeKey = input.dedupeKey;

  try {
    if (input.dedupeKey) {
      const result = await Notification.updateOne(
        { dedupeKey: input.dedupeKey },
        { $setOnInsert: doc } as any,
        { upsert: true },
      );
      if (!result.upsertedCount) return false;
      const created = await Notification.findById(result.upsertedId);
      if (created) deliverRealtime(created);
      return true;
    }

    const created = await Notification.create(doc as any);
    deliverRealtime(created);
    return true;
  } catch (error: any) {
    if (error?.code === 11000) return false;
    console.warn('Could not create notification:', error?.message ?? error);
    return false;
  }
}

export async function notifyFamily(
  family: FamilyLike,
  input: Omit<CreateNotificationInput, 'family' | 'recipient'> & { excludeUserId?: string },
): Promise<number> {
  const { excludeUserId, ...payload } = input;
  const recipients = family.members
    .map((member) => String(member.user))
    .filter((recipient) => recipient !== excludeUserId);

  const results = await Promise.all(
    recipients.map((recipient) => createNotification({ ...payload, family: family._id, recipient })),
  );
  return results.filter(Boolean).length;
}
