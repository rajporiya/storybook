import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { registerSchema, loginSchema } from '../validators/auth.js';
import { env } from '../config/env.js';
import { redis } from '../config/redis.js';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) return res.status(409).json({ error: 'Email already in use' });
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({ name: data.name, email: data.email, passwordHash });
    const token = jwt.sign({ sub: user._id, email: user.email }, env.jwtSecret, { expiresIn: env.jwtExpiresIn as any });
    await redis.set(`session:${user._id}`, token, 'EX', 60 * 60 * 24 * 7).catch(() => {});
    res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email } });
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
    const token = jwt.sign({ sub: user._id, email: user.email }, env.jwtSecret, { expiresIn: env.jwtExpiresIn as any });
    await redis.set(`session:${user._id}`, token, 'EX', 60 * 60 * 24 * 7).catch(() => {});
    res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (e: any) {
    res.status(400).json({ error: e.message ?? 'Invalid input' });
  }
});

authRouter.post('/logout', async (req, res) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(auth.slice(7), env.jwtSecret) as any;
      await redis.del(`session:${decoded.sub}`).catch(() => {});
    } catch {}
  }
  res.json({ ok: true });
});
