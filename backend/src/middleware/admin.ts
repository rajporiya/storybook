import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

declare global {
  namespace Express {
    interface Request {
      adminEmail?: string;
      adminName?: string;
    }
  }
}

type AdminToken = {
  role?: string;
  email?: string;
  name?: string;
};

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Administrator sign-in required' });
    return;
  }

  try {
    const decoded = jwt.verify(header.slice(7), env.jwtSecret) as AdminToken;
    if (decoded.role !== 'admin') {
      res.status(403).json({ error: 'This account does not have administrator access' });
      return;
    }
    req.adminEmail = decoded.email ?? env.adminEmail;
    req.adminName = decoded.name ?? env.adminName;
    next();
  } catch {
    res.status(401).json({ error: 'Your administrator session has expired. Please sign in again.' });
  }
}
