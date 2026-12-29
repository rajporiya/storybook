import { Router } from 'express';
import { z } from 'zod';
import { Memory } from '../models/Memory.js';
import { User } from '../models/User.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireTrialAccess } from '../middleware/trial.js';
import { ensureFamily } from './family-helpers.js';
import { assertFamilyStorageAvailable, bytesOfList } from '../services/storage.js';

export const onboardingRouter = Router();
onboardingRouter.use(requireAuth);
onboardingRouter.use(requireTrialAccess);

const dataUrl = z
  .string()
  .max(12_000_000, 'That photo is too large')
  .regex(/^data:image\/(?:jpeg|jpg|png|webp|avif|gif|heic|heif);base64,/i, 'Photos must be JPG, PNG or HEIC');

const firstMemorySchema = z.object({
  title: z.string().trim().min(1, 'Add a title for your memory').max(120, 'That title is too long'),
  body: z.string().trim().min(1, 'Write a few words about your memory').max(5000, 'That memory is too long'),
  photos: z.array(dataUrl).max(10, 'You can add up to 10 photos').optional().default([]),
});

onboardingRouter.post('/first-memory', requireAuth, async (req, res) => {
  try {
    const data = firstMemorySchema.parse(req.body);
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    const family = await ensureFamily(user as any);

    await assertFamilyStorageAvailable(family, bytesOfList(data.photos));
    const memory = await Memory.create({
      family: family._id,
      owner: userId,
      authorName: user.name,
      title: data.title,
      body: data.body,
      photos: data.photos,
    });
    await User.findByIdAndUpdate(userId, { onboardingCompleted: true });

    res.status(201).json({
      memory: {
        id: String(memory._id),
        title: memory.title,
        body: memory.body,
        photos: memory.photos,
        createdAt: memory.createdAt,
      },
      onboardingComplete: true,
    });
  } catch (e: any) {
    const message = e?.issues?.[0]?.message ?? e?.message ?? 'Could not save your memory';
    const status = typeof e?.status === 'number' ? e.status : 400;
    res.status(status).json({ error: message });
  }
});

onboardingRouter.post('/skip', requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthedRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Please log in to continue' });
    await User.findByIdAndUpdate(userId, { onboardingCompleted: true });
    res.json({ onboardingComplete: true });
  } catch {
    res.status(500).json({ error: 'Could not update your onboarding' });
  }
});
