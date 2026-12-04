import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export type AuthedRequest = Pick<Request, 'userId'>;

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please log in to continue' });
    return;
  }

  try {
    const decoded = jwt.verify(header.slice(7), env.jwtSecret) as { sub?: string };
    if (!decoded?.sub) throw new Error('Missing subject');
    req.userId = String(decoded.sub);
    next();
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }
}
