import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { registerSchema, loginSchema } from '../validators/auth.js';
import { env } from '../config/env.js';
import { redis } from '../config/redis.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { ensureFamily } from './family-helpers.js';
import { getTrialStatus } from '../services/trial.js';

export const authRouter = Router();

function publicUser(user: { _id: unknown; name: string; email: string; onboardingCompleted?: boolean; familyId?: unknown }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    onboardingComplete: user.onboardingCompleted === true,
    familyId: user.familyId ? String(user.familyId) : null,
  };
}

function cacheSession(userId: unknown, token: string) {
  if (redis.status !== 'ready') return;
  void redis.set(`session:${String(userId)}`, token, 'EX', 60 * 60 * 24 * 7).catch(() => {});
}

function issueToken(user: { _id: unknown; email: string; sessionVersion?: number }) {
  return jwt.sign(
    { sub: user._id, email: user.email, sessionVersion: Number(user.sessionVersion ?? 0) },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as any },
  );
}

authRouter.post('/register', async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) return res.status(409).json({ error: 'Email already in use' });
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({ name: data.name, email: data.email, passwordHash });
    const family = await ensureFamily(user as any);
    if (data.familyName) {
      family.name = data.familyName;
      await family.save();
    }
    const token = issueToken(user);
    cacheSession(user._id, token);
    res.status(201).json({ token, user: publicUser(user), trial: getTrialStatus(user, family) });
  } catch (e: any) {
    res.status(400).json({ error: e.message ?? 'Invalid input' });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    if (user.suspended) {
      return res.status(403).json({
        error: 'This account has been suspended. Please contact support.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }
    const family = await ensureFamily(user as any);
    const token = issueToken(user);
    cacheSession(user._id, token);
    res.json({ token, user: publicUser(user), trial: getTrialStatus(user, family) });
  } catch (e: any) {
    res.status(400).json({ error: e.message ?? 'Invalid input' });
  }
});

authRouter.get('/me', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    const family = await ensureFamily(user as any);
    res.json({ user: publicUser(user), trial: getTrialStatus(user, family) });
  } catch {
    res.status(500).json({ error: 'Could not load your account' });
  }
});

authRouter.post('/logout', async (req, res) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(auth.slice(7), env.jwtSecret) as any;
      if (redis.status === 'ready') await redis.del(`session:${decoded.sub}`).catch(() => {});
    } catch {}
  }
  res.json({ ok: true });
});
