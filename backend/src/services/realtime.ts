import type { Server as HttpServer } from 'node:http';
import { Server as IOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';

let io: IOServer | null = null;

type PresenceEntry = { userId: string; name: string; sockets: Set<string> };
const presence = new Map<string, Map<string, PresenceEntry>>();

function familyRoom(familyId: string) {
  return `family:${familyId}`;
}

function serializePresence(familyId: string) {
  const entries = presence.get(familyId);
  if (!entries) return [];
  return [...entries.values()].map((entry) => ({ userId: entry.userId, name: entry.name }));
}

export function initRealtime(httpServer: HttpServer) {
  if (io) return io;
  io = new IOServer(httpServer, {
    cors: { origin: true, credentials: true },
    path: '/socket.io',
  });

  io.use(async (socket, next) => {
    try {
      const token = String((socket.handshake.auth as { token?: string } | undefined)?.token ?? '');
      if (!token) return next(new Error('unauthorized'));
      const decoded = jwt.verify(token, env.jwtSecret) as { sub?: string; sessionVersion?: number; role?: string };
      if (!decoded?.sub) return next(new Error('unauthorized'));
      if (decoded.role === 'admin') {
        socket.data.userId = 'admin';
        socket.data.name = 'Admin';
        return next();
      }
      const user = await User.findById(decoded.sub).select('name suspended sessionVersion familyId').lean();
      if (!user || (user as any).suspended) return next(new Error('unauthorized'));
      if (Number((user as any).sessionVersion ?? 0) !== Number(decoded.sessionVersion ?? 0)) {
        return next(new Error('unauthorized'));
      }
      const userAny = user as any;
      const family = userAny.familyId ? await Family.findById(userAny.familyId).select('members').lean() : null;
      socket.data.userId = String(decoded.sub);
      socket.data.name = userAny.name ?? 'Family member';
      socket.data.familyId = family ? String((family as any)._id) : '';
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.data.userId ?? '');
    const name = String(socket.data.name ?? '');
    const familyId = String(socket.data.familyId ?? '');

    if (familyId && userId && userId !== 'admin') {
      void socket.join(familyRoom(familyId));
      void socket.join(`user:${userId}`);
      let entries = presence.get(familyId);
      if (!entries) {
        entries = new Map();
        presence.set(familyId, entries);
      }
      const entry = entries.get(userId) ?? { userId, name, sockets: new Set<string>() };
      entry.name = name;
      entry.sockets.add(socket.id);
      entries.set(userId, entry);
      io?.to(familyRoom(familyId)).emit('presence', { members: serializePresence(familyId) });
    }

    socket.on('typing', (payload: { chat?: string; typing?: boolean }) => {
      if (!familyId) return;
      socket.to(familyRoom(familyId)).emit('typing', {
        userId,
        name,
        chat: String(payload?.chat ?? 'group'),
        typing: Boolean(payload?.typing),
      });
    });

    socket.on('activity', (payload: { label?: string }) => {
      if (!familyId || !payload?.label) return;
      socket.to(familyRoom(familyId)).emit('activity', {
        userId,
        name,
        label: String(payload.label).slice(0, 140),
        at: new Date().toISOString(),
      });
    });

    socket.on('disconnect', () => {
      if (!familyId || !userId) return;
      const entries = presence.get(familyId);
      const entry = entries?.get(userId);
      if (!entry) return;
      entry.sockets.delete(socket.id);
      if (!entry.sockets.size) {
        entries?.delete(userId);
        if (entries && !entries.size) presence.delete(familyId);
      }
      io?.to(familyRoom(familyId)).emit('presence', { members: serializePresence(familyId) });
    });
  });

  return io;
}

export function getIO() {
  return io;
}

export function emitToFamily(familyId: string, event: string, data: unknown) {
  io?.to(familyRoom(String(familyId))).emit(event, data);
}

export function emitToUser(userId: string, event: string, data: unknown) {
  io?.to(`user:${String(userId)}`).emit(event, data);
}

export function onlineMemberIds(familyId: string): string[] {
  return [...(presence.get(String(familyId))?.keys() ?? [])];
}

export function serializeOnline(familyId: string) {
  return serializePresence(String(familyId));
}
