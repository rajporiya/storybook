import * as webpush from 'web-push';
import { env } from '../config/env.js';
import { PushSubscription } from '../models/PushSubscription.js';

let keys = { publicKey: env.vapidPublicKey, privateKey: env.vapidPrivateKey };
let configured = false;

function ensureConfigured() {
  if (configured) return;
  if (!keys.publicKey || !keys.privateKey) {
    const generated = webpush.generateVAPIDKeys();
    keys = { publicKey: generated.publicKey, privateKey: generated.privateKey };
  }
  webpush.setVapidDetails(env.vapidSubject, keys.publicKey, keys.privateKey);
  configured = true;
}

export function vapidPublicKey(): string {
  ensureConfigured();
  return keys.publicKey;
}

export type PushPayload = { title: string; body?: string; link?: string; tag?: string };

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  try {
    ensureConfigured();
    const subscriptions = await PushSubscription.find({ user: userId }).limit(20);
    let delivered = 0;
    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
          },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12 },
        );
        delivered += 1;
      } catch (error: any) {
        const status = Number(error?.statusCode ?? 0);
        if (status === 404 || status === 410) {
          await PushSubscription.deleteOne({ _id: subscription._id }).catch(() => undefined);
        }
      }
    }
    return delivered;
  } catch {
    return 0;
  }
}

export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  let total = 0;
  for (const userId of userIds) total += await sendPushToUser(userId, payload);
  return total;
}
