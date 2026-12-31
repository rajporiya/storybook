import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireTrialAccess } from '../middleware/trial.js';
import { addClient, removeClient } from '../services/events.js';
import { serializeNotification } from '../services/notifications.js';
import { vapidPublicKey } from '../services/webpush.js';

export const notificationRouter = Router();

/* Server-sent events use a query token because EventSource cannot set headers. */
notificationRouter.get('/stream', async (req, res) => {
  const token = String(req.query.token ?? '');
  if (!token) {
    res.status(401).json({ error: 'Please log in to continue' });
    return;
  }

  let userId = '';
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as { sub?: string; sessionVersion?: number };
    if (!decoded?.sub) throw new Error('Missing subject');
    userId = String(decoded.sub);
    const user = await User.findById(userId).select('suspended sessionVersion').lean();
    if (!user) throw new Error('Missing user');
    if ((user as any).suspended) throw new Error('Suspended');
    if (Number((user as any).sessionVersion ?? 0) !== Number(decoded.sessionVersion ?? 0)) {
      throw new Error('Revoked');
    }
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please log in again.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  res.write('retry: 5000\n\n');
  res.write(`event: ready\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  addClient(userId, res);
  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      // The close handler removes the client.
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeClient(userId, res);
  });
});

notificationRouter.use(requireAuth);
notificationRouter.use(requireTrialAccess);

notificationRouter.get('/', async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20) || 20));

    const [notifications, unread] = await Promise.all([
      Notification.find({ recipient: userId }).sort({ createdAt: -1 }).limit(limit),
      Notification.countDocuments({ recipient: userId, read: false }),
    ]);

    res.json({ notifications: notifications.map(serializeNotification), unread });
  } catch {
    res.status(500).json({ error: 'Could not load your notifications' });
  }
});

notificationRouter.get('/push/key', async (_req, res) => {
  try {
    res.json({ key: vapidPublicKey() });
  } catch {
    res.status(500).json({ error: 'Push notifications are not configured on this server' });
  }
});

notificationRouter.post('/push/subscribe', async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        endpoint: z.string().url().max(1000),
        keys: z.object({ p256dh: z.string().min(10).max(400), auth: z.string().min(4).max(400) }),
      })
      .parse(req.body ?? {});
    await PushSubscription.findOneAndUpdate(
      { endpoint: data.endpoint },
      {
        $set: {
          user: userId,
          keys: data.keys,
          userAgent: String(req.headers['user-agent'] ?? '').slice(0, 300),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true },
    );
    res.json({ ok: true });
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? 'Could not save that device' });
  }
});

notificationRouter.post('/push/unsubscribe', async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const endpoint = String((req.body as { endpoint?: string })?.endpoint ?? '');
    if (endpoint) await PushSubscription.deleteOne({ endpoint, user: userId });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not remove that device' });
  }
});

notificationRouter.post('/read-all', async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    await Notification.updateMany(
      { recipient: userId, read: false },
      { $set: { read: true, readAt: new Date() } },
    );
    res.json({ ok: true, unread: 0 });
  } catch {
    res.status(500).json({ error: 'Could not mark your notifications as read' });
  }
});

notificationRouter.post('/:id/read', async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id as any, recipient: userId },
      { $set: { read: true, readAt: new Date() } },
      { new: true },
    );
    if (!notification) return res.status(404).json({ error: 'That notification was not found' });

    const unread = await Notification.countDocuments({ recipient: userId, read: false });
    res.json({ notification: serializeNotification(notification), unread });
  } catch {
    res.status(500).json({ error: 'Could not update that notification' });
  }
});

notificationRouter.delete('/:id', async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const result = await Notification.deleteOne({ _id: req.params.id as any, recipient: userId });
    if (!result.deletedCount) return res.status(404).json({ error: 'That notification was not found' });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not delete that notification' });
  }
});

notificationRouter.get('/preferences', async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const user = await User.findById(userId).select('digestOptIn locale');
    res.json({ digestOptIn: Boolean(user?.digestOptIn), locale: user?.locale ?? 'en' });
  } catch {
    res.status(500).json({ error: 'Could not load your notification settings' });
  }
});

notificationRouter.patch('/preferences', async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        digestOptIn: z.boolean().optional(),
        locale: z.enum(['en', 'hi', 'gu', 'mr', 'ta']).optional(),
      })
      .parse(req.body);
    const update: Record<string, unknown> = {};
    if (data.digestOptIn !== undefined) update.digestOptIn = data.digestOptIn;
    if (data.locale !== undefined) update.locale = data.locale;
    const user = await User.findByIdAndUpdate(userId, { $set: update }, { new: true }).select('digestOptIn locale');
    res.json({ digestOptIn: Boolean(user?.digestOptIn), locale: user?.locale ?? 'en' });
  } catch (error: any) {
    const message = error?.issues?.[0]?.message ?? 'Could not save that setting';
    res.status(400).json({ error: message });
  }
});
