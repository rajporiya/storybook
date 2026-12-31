import { Router, type Response } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireTrialAccess } from '../middleware/trial.js';
import { User } from '../models/User.js';
import { Memory } from '../models/Memory.js';
import { PublicStory } from '../models/PublicStory.js';
import { Report } from '../models/Report.js';
import { ensureFamily } from './family-helpers.js';
import { moderateImages, moderateText, rateLimit } from '../services/safety.js';

function fail(res: Response, error: any, fallback: string) {
  const message = error?.issues?.[0]?.message ?? error?.message ?? fallback;
  const status = typeof error?.status === 'number' ? error.status : 400;
  res.status(status).json({ error: message });
}

export function serializePublicStory(story: any) {
  return {
    id: String(story._id),
    title: story.title,
    body: story.body,
    excerpt: story.excerpt,
    category: story.category,
    coverPhoto: story.coverPhoto,
    authorName: story.authorName,
    authorRole: story.authorRole,
    heartsCount: story.heartsCount ?? 0,
    views: story.views ?? 0,
    status: story.status,
    moderationNote: story.moderationNote ?? '',
    publishedAt: story.publishedAt,
    createdAt: story.createdAt,
  };
}

/* -------------------------------- family ---------------------------------- */

export const storiesFamilyRouter = Router();
storiesFamilyRouter.use(requireAuth);
storiesFamilyRouter.use(requireTrialAccess);

async function context(req: AuthedRequest) {
  if (!req.userId) return null;
  const user = await User.findById(req.userId);
  if (!user) return null;
  const family = await ensureFamily(user as any);
  return { user, family };
}

storiesFamilyRouter.get('/', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const stories = await PublicStory.find({ family: ctx.family._id }).sort({ createdAt: -1 }).limit(60);
    res.json({ stories: stories.map(serializePublicStory) });
  } catch (error) {
    fail(res, error, 'Could not load your published stories');
  }
});

storiesFamilyRouter.post('/', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const data = z
      .object({
        memoryId: z.string().max(40).optional(),
        title: z.string().trim().min(2, 'Add a title for your story').max(140),
        body: z.string().trim().min(20, 'Write a little more for the story').max(5000),
        category: z.string().trim().max(60).optional(),
        coverPhoto: z.string().max(12_000_000).optional(),
      })
      .parse(req.body ?? {});

    let memory: any = null;
    if (data.memoryId && Types.ObjectId.isValid(data.memoryId)) {
      memory = await Memory.findOne({ _id: data.memoryId, family: ctx.family._id });
      if (!memory) return res.status(404).json({ error: 'That memory was not found' });
      if (String(memory.owner) !== String(ctx.user._id) && String(ctx.family.owner) !== String(ctx.user._id)) {
        return res.status(403).json({ error: 'Only the person who wrote that memory can publish it' });
      }
    }

    const moderation = await moderateText(`${data.title}\n${data.body}`);
    const imageModeration = await moderateImages([data.coverPhoto || memory?.photos?.[0] || '']);
    const status = moderation.ok && imageModeration.ok ? 'approved' : 'rejected';
    const rejectionNote = !moderation.ok ? moderation.reason : !imageModeration.ok ? imageModeration.reason : '';
    const excerpt = data.body.replace(/\s+/g, ' ').slice(0, 220) + (data.body.length > 220 ? '…' : '');

    const story = await PublicStory.create({
      family: ctx.family._id,
      memory: memory?._id ?? null,
      publishedBy: ctx.user._id,
      authorName: ctx.user.name,
      authorRole: memory ? 'Family storyteller' : 'Family storyteller',
      title: data.title,
      body: data.body,
      excerpt,
      category: data.category?.trim() || 'Family',
      coverPhoto: data.coverPhoto || memory?.photos?.[0] || '',
      status,
      moderationNote: rejectionNote,
      publishedAt: status === 'approved' ? new Date() : null,
    });

    if (status === 'rejected') {
      return res.status(422).json({ error: "That story didn't pass our safety check. Edit it and try again." });
    }
    res.status(201).json({ story: serializePublicStory(story) });
  } catch (error) {
    fail(res, error, 'Could not publish that story');
  }
});

storiesFamilyRouter.delete('/:id', async (req, res) => {
  try {
    const ctx = await context(req as AuthedRequest);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const story = await PublicStory.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!story) return res.status(404).json({ error: 'That story was not found' });
    if (String(story.publishedBy) !== String(ctx.user._id) && String(ctx.family.owner) !== String(ctx.user._id)) {
      return res.status(403).json({ error: 'Only the person who published it can remove it' });
    }
    await story.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    fail(res, error, 'Could not remove that story');
  }
});

/* -------------------------------- public ---------------------------------- */

export const storiesPublicRouter = Router();

storiesPublicRouter.get('/', async (req, res) => {
  try {
    const category = String(req.query.category ?? '').trim();
    const query: Record<string, unknown> = { status: 'approved' };
    if (category && category !== 'All stories') query.category = category;
    const stories = await PublicStory.find(query).sort({ publishedAt: -1 }).limit(60);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ stories: stories.map(serializePublicStory) });
  } catch {
    res.status(500).json({ error: 'Could not load public stories' });
  }
});

storiesPublicRouter.get('/:id', async (req, res) => {
  try {
    if (!Types.ObjectId.isValid(String(req.params.id))) return res.status(404).json({ error: 'That story was not found' });
    const story = await PublicStory.findOneAndUpdate(
      { _id: req.params.id as any, status: 'approved' },
      { $inc: { views: 1 } },
      { new: true },
    );
    if (!story) return res.status(404).json({ error: 'That story was not found' });
    res.json({ story: serializePublicStory(story) });
  } catch {
    res.status(500).json({ error: 'Could not load that story' });
  }
});

storiesPublicRouter.post('/:id/heart', async (req, res) => {
  try {
    const ip = String(req.ip ?? 'guest');
    if (!rateLimit(`story-heart:${ip}`, 60, 60 * 1000)) return res.status(429).json({ error: 'Please slow down.' });
    if (!Types.ObjectId.isValid(String(req.params.id))) return res.status(404).json({ error: 'That story was not found' });
    const story = await PublicStory.findOneAndUpdate(
      { _id: req.params.id as any, status: 'approved' },
      { $inc: { heartsCount: 1 } },
      { new: true },
    );
    if (!story) return res.status(404).json({ error: 'That story was not found' });
    res.json({ heartsCount: story.heartsCount });
  } catch {
    res.status(500).json({ error: 'Could not heart that story' });
  }
});

storiesPublicRouter.post('/:id/report', async (req, res) => {
  try {
    const ip = String(req.ip ?? 'guest');
    if (!rateLimit(`report:${ip}`, 20, 10 * 60 * 1000)) return res.status(429).json({ error: 'Too many reports in a short time.' });
    if (!Types.ObjectId.isValid(String(req.params.id))) return res.status(404).json({ error: 'That story was not found' });
    const story = await PublicStory.findById(req.params.id);
    if (!story) return res.status(404).json({ error: 'That story was not found' });
    const data = z
      .object({
        reason: z.string().trim().max(120).optional(),
        details: z.string().trim().max(1000).optional(),
        reporterName: z.string().trim().max(80).optional(),
      })
      .parse(req.body ?? {});
    await Report.create({
      family: story.family,
      reporterName: data.reporterName ?? '',
      targetType: 'story',
      targetId: String(story._id),
      reason: data.reason ?? 'other',
      details: data.details ?? '',
    });
    res.json({ ok: true, message: 'Thank you — our moderators will review this story.' });
  } catch (error) {
    fail(res, error, 'Could not send that report');
  }
});
