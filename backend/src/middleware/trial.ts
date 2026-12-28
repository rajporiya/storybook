import type { NextFunction, Request, Response } from 'express';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { ensureFamily } from '../routes/family-helpers.js';
import { getTrialStatus } from '../services/trial.js';

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Expired free-trial accounts can still log in and read their family
 * overview (so the app can show the upgrade dialog), but cannot create,
 * update or delete anything. Upgrade/payment routes are intentionally
 * not guarded by this middleware.
 */
export async function requireTrialAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (READ_METHODS.has(req.method)) {
    next();
    return;
  }

  const userId = (req as Request & { userId?: string }).userId;
  if (!userId) {
    res.status(401).json({ error: 'Please log in to continue' });
    return;
  }

  try {
    const user = await User.findById(userId);
    if (!user) {
      res.status(401).json({ error: 'Please log in to continue' });
      return;
    }

    const family =
      (user.familyId ? await Family.findById(user.familyId) : null) ??
      (await ensureFamily(user as any));

    const status = getTrialStatus(user, family);
    if (status.expired) {
      res.status(403).json({
        error: 'Your 7-day free trial has ended. Continue to purchase Premium to keep using StoryBook.',
        code: 'TRIAL_EXPIRED',
      });
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
}
