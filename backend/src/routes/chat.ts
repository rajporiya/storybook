import { Router, type Response } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireTrialAccess } from '../middleware/trial.js';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { ensureFamily, initialsOf } from './family-helpers.js';
import { createNotification, notifyFamily } from '../services/notifications.js';
import { assertFamilyStorageAvailable, bytesOf } from '../services/storage.js';
import { emitToFamily, emitToUser } from '../services/realtime.js';

export const chatRouter = Router();
chatRouter.use(requireAuth);
chatRouter.use(requireTrialAccess);

async function context(req: AuthedRequest) {
  if (!req.userId) return null;
  const user = await User.findById(req.userId);
  if (!user) return null;
  const family = (user.familyId ? await Family.findById(user.familyId) : null) ?? (await ensureFamily(user as any));
  return { user, family };
}

function handleError(res: Response, error: any, fallback = 'Something went wrong') {
  const message = error?.issues?.[0]?.message ?? error?.message ?? fallback;
  const status = typeof error?.status === 'number' ? error.status : 400;
  res.status(status).json({ error: message });
}

function serializeMessage(message: any, userId: string) {
  const senderId = String(message.sender);
  const mine = senderId === userId;
  const readByIds = (message.readBy ?? []).map((id: unknown) => String(id));
  return {
    id: String(message._id),
    senderId,
    senderName: message.senderName || 'Family member',
    body: message.body ?? '',
    media: message.media ?? null,
    createdAt: message.createdAt,
    mine,
    read: mine ? readByIds.some((id: string) => id !== senderId) : readByIds.includes(userId),
  };
}

const mediaPattern = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,/i;

const sendSchema = z.object({
  chat: z.string().min(1, 'Choose a chat'),
  body: z.string().trim().max(4000, 'Message is too long').optional().default(''),
  media: z.string().max(6_000_000, 'Image is too large').optional(),
});

const chatTargetSchema = z.object({
  chat: z.string().min(1, 'Choose a chat'),
});

/* ----------------------------- conversations ---------------------------- */

chatRouter.get('/conversations', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { user, family } = ctx;
    const userId = String(user._id);

    const memberIds = family.members.map((member) => member.user);
    const users = await User.find({ _id: { $in: memberIds } }).select('name email').lean();
    const usersById = new Map(users.map((item: any) => [String(item._id), item]));

    const [groupLast, groupUnread] = await Promise.all([
      ChatMessage.findOne({ family: family._id, recipient: null }).sort({ createdAt: -1 }).lean(),
      ChatMessage.countDocuments({
        family: family._id,
        recipient: null,
        sender: { $ne: user._id },
        readBy: { $ne: user._id },
      }),
    ]);

    const conversations: any[] = [
      {
        id: 'group',
        kind: 'group',
        title: family.name,
        subtitle: `${family.members.length} ${family.members.length === 1 ? 'member' : 'members'}`,
        initials: initialsOf(family.name),
        role: 'Family group',
        lastMessage: groupLast
          ? {
              body: (groupLast as any).media ? 'Photo' : (groupLast as any).body,
              senderName: (groupLast as any).senderName,
              createdAt: (groupLast as any).createdAt,
              mine: String((groupLast as any).sender) === userId,
              read:
                String((groupLast as any).sender) === userId
                  ? ((groupLast as any).readBy ?? []).some((id: unknown) => String(id) !== userId)
                  : true,
            }
          : null,
        unread: groupUnread,
      },
    ];

    for (const member of family.members) {
      const memberId = String(member.user);
      if (memberId === userId) continue;
      const memberUser: any = usersById.get(memberId);
      const name = memberUser?.name ?? 'Family member';
      const [last, unread] = await Promise.all([
        ChatMessage.findOne({
          family: family._id,
          $or: [
            { sender: user._id, recipient: member.user },
            { sender: member.user, recipient: user._id },
          ],
        })
          .sort({ createdAt: -1 })
          .lean(),
        ChatMessage.countDocuments({
          family: family._id,
          sender: member.user,
          recipient: user._id,
          readBy: { $ne: user._id },
        }),
      ]);
      conversations.push({
        id: memberId,
        kind: 'direct',
        title: name,
        subtitle: member.role,
        initials: initialsOf(name),
        role: member.role,
        lastMessage: last
          ? {
              body: (last as any).media ? 'Photo' : (last as any).body,
              senderName: (last as any).senderName,
              createdAt: (last as any).createdAt,
              mine: String((last as any).sender) === userId,
              read:
                String((last as any).sender) === userId
                  ? ((last as any).readBy ?? []).some((id: unknown) => String(id) !== userId)
                  : true,
            }
          : null,
        unread,
      });
    }

    conversations.sort((a, b) => {
      const aTime = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const bTime = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
      if (bTime !== aTime) return bTime - aTime;
      if (a.kind === 'group') return -1;
      if (b.kind === 'group') return 1;
      return a.title.localeCompare(b.title);
    });

    res.json({ conversations });
  } catch (error) {
    handleError(res, error, 'Could not load your chats');
  }
});

/* -------------------------------- messages ------------------------------ */

chatRouter.get('/messages', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { user, family } = ctx;
    const userId = String(user._id);
    const target = String(req.query.chat ?? 'group');

    let filter: Record<string, unknown>;
    if (target === 'group') {
      filter = { family: family._id, recipient: null };
    } else {
      const member = family.members.find((item) => String(item.user) === target);
      if (!member) return res.status(404).json({ error: 'That family member is not in this family' });
      filter = {
        family: family._id,
        $or: [
          { sender: user._id, recipient: member.user },
          { sender: member.user, recipient: user._id },
        ],
      };
    }

    const latest = await ChatMessage.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const messages = latest.reverse().map((message) => serializeMessage(message, userId));
    res.json({ chat: target, messages });
  } catch (error) {
    handleError(res, error, 'Could not load messages');
  }
});

chatRouter.post('/messages', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { user, family } = ctx;
    const data = sendSchema.parse(req.body);

    const body = data.body.trim();
    const media = data.media?.trim() || '';
    if (!body && !media) return res.status(400).json({ error: 'Type a message or add a photo' });
    if (media && !mediaPattern.test(media)) {
      return res.status(400).json({ error: 'Only JPG, PNG, WEBP or GIF images are allowed' });
    }

    let recipient = null;
    if (data.chat !== 'group') {
      const member = family.members.find((item) => String(item.user) === data.chat);
      if (!member) return res.status(404).json({ error: 'That family member is not in this family' });
      if (data.chat === String(user._id)) {
        return res.status(400).json({ error: 'You cannot message yourself' });
      }
      recipient = member.user;
    }

    if (media) await assertFamilyStorageAvailable(family, bytesOf(media));
    const created = await ChatMessage.create({
      family: family._id,
      sender: user._id,
      senderName: user.name,
      recipient,
      body: body.slice(0, 4000),
      media: media || null,
      readBy: [user._id],
    });

    // Notify everyone who should see this message (real-time SSE + bell inbox).
    const preview = body ? body.slice(0, 140) : 'Sent a photo';
    const link = `/dashboard/whatsapp?chat=${recipient ? encodeURIComponent(String(user._id)) : 'group'}`;
    if (recipient) {
      await createNotification({
        family: family._id,
        recipient,
        actor: user._id,
        actorName: user.name,
        type: 'chat',
        title: `New message from ${user.name}`,
        body: preview,
        link,
      });
    } else {
      await notifyFamily(family, {
        actor: user._id,
        actorName: user.name,
        type: 'chat',
        title: `New message from ${user.name}`,
        body: preview,
        link,
        excludeUserId: String(user._id),
      });
    }

    // Socket.IO delivery: each side receives the message framed for their own view.
    if (recipient) {
      emitToUser(String(user._id), 'chat:message', { chat: String(recipient), message: serializeMessage(created, String(user._id)) });
      emitToUser(String(recipient), 'chat:message', { chat: String(user._id), message: serializeMessage(created, String(recipient)) });
    } else {
      emitToFamily(String(family._id), 'chat:message', { chat: 'group', message: serializeMessage(created, '__broadcast__') });
    }

    res.status(201).json({ message: serializeMessage(created, String(user._id)) });
  } catch (error) {
    handleError(res, error, 'Could not send your message');
  }
});

chatRouter.post('/read', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { user, family } = ctx;
    const data = chatTargetSchema.parse(req.body);

    let filter: Record<string, unknown>;
    if (data.chat === 'group') {
      filter = {
        family: family._id,
        recipient: null,
        sender: { $ne: user._id },
        readBy: { $ne: user._id },
      };
    } else {
      const member = family.members.find((item) => String(item.user) === data.chat);
      if (!member) return res.status(404).json({ error: 'That family member is not in this family' });
      filter = {
        family: family._id,
        sender: member.user,
        recipient: user._id,
        readBy: { $ne: user._id },
      };
    }

    await ChatMessage.updateMany(filter, { $addToSet: { readBy: user._id } });
    emitToFamily(String(family._id), 'chat:read', { by: String(user._id), chat: data.chat });
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, 'Could not mark messages as read');
  }
});
