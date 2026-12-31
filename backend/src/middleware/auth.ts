import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { isSessionActive, touchSession } from '../services/security.js';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export type AuthedRequest = Pick<Request, 'userId'>;

type UserToken = {
  sub?: string;
  sessionVersion?: number;
  sid?: string;
};

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please log in to continue' });
    return;
  }

  let decoded: UserToken;
  try {
    decoded = jwt.verify(header.slice(7), env.jwtSecret) as UserToken;
    if (!decoded?.sub) throw new Error('Missing subject');
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please log in again.' });
    return;
  }

  try {
    const user = await User.findById(decoded.sub).select('suspended sessionVersion').lean();
    if (!user) {
      res.status(401).json({ error: 'Your session has expired. Please log in again.' });
      return;
    }
    if ((user as any).suspended) {
      res.status(401).json({ error: 'This account has been suspended. Contact support.', code: 'ACCOUNT_SUSPENDED' });
      return;
    }
    const currentVersion = Number((user as any).sessionVersion ?? 0);
    const tokenVersion = Number(decoded.sessionVersion ?? 0);
    if (currentVersion !== tokenVersion) {
      res.status(401).json({ error: 'Your session has expired. Please log in again.', code: 'SESSION_REVOKED' });
      return;
    }
    if (decoded.sid) {
      const active = await isSessionActive(decoded.sid);
      if (!active) {
        res.status(401).json({ error: 'This device has been signed out. Please log in again.', code: 'SESSION_REVOKED' });
        return;
      }
      touchSession(decoded.sid);
    }
    req.userId = String(decoded.sub);
    void User.updateOne({ _id: decoded.sub }, { $set: { lastActiveAt: new Date() } }).catch(() => undefined);
    next();
  } catch {
    res.status(500).json({ error: 'Could not verify your session. Please try again.' });
  }
}
