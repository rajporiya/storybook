import { Router } from 'express';
import { z } from 'zod';
import { Book } from '../models/Book.js';
import { Report } from '../models/Report.js';
import { Announcement } from '../models/Announcement.js';
import { bookFileExists, bookFilePath, loadBookSections } from '../services/book-files.js';
import { serializePublicBook } from '../services/book-serialize.js';
import { rateLimit } from '../services/safety.js';
import { guestPublicRouter } from './guest.js';
import { wallsPublicRouter } from './walls.js';
import { storiesPublicRouter } from './stories.js';
import { publicExtrasRouter } from './public-extras.js';

export const publicRouter = Router();

publicRouter.use('/', publicExtrasRouter);
publicRouter.use('/guest', guestPublicRouter);
publicRouter.use('/walls', wallsPublicRouter);
publicRouter.use('/stories', storiesPublicRouter);

function tokenOf(value: string) {
  return typeof value === 'string' && /^[a-f0-9]{32,80}$/i.test(value) ? value : '';
}

function activeWindowFilter() {
  const now = new Date();
  return {
    active: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
    ],
  };
}

/** Public site banner: announcements aimed at everyone. */
publicRouter.get('/announcements', async (_req, res) => {
  try {
    const items = await Announcement.find({ ...activeWindowFilter(), audience: 'all' })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('title body tone startsAt endsAt');
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      announcements: items.map((item) => ({
        id: String(item._id),
        title: item.title,
        body: item.body,
        tone: item.tone,
      })),
    });
  } catch {
    res.json({ announcements: [] });
  }
});

publicRouter.get('/books/:token', async (req, res) => {
  try {
    const token = tokenOf(req.params.token);
    if (!token) return res.status(404).json({ error: 'That shared book was not found' });
    const book = await Book.findOne({ shareToken: token, shared: true });
    if (!book) return res.status(404).json({ error: 'That shared book was not found or is no longer shared' });

    const sections = book.status === 'ready' ? await loadBookSections(String(book._id)) : null;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ book: serializePublicBook(book, sections) });
  } catch {
    res.status(500).json({ error: 'Could not open that shared book' });
  }
});

publicRouter.post('/books/:token/report', async (req, res) => {
  try {
    const ip = String(req.ip ?? 'guest');
    if (!rateLimit(`report-book:${ip}`, 20, 10 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many reports in a short time.' });
    }
    const token = tokenOf(String(req.params.token));
    if (!token) return res.status(404).json({ error: 'That shared book was not found' });
    const book = await Book.findOne({ shareToken: token, shared: true });
    if (!book) return res.status(404).json({ error: 'That shared book was not found or is no longer shared' });
    const data = z
      .object({
        reason: z.string().trim().max(120).optional(),
        details: z.string().trim().max(1000).optional(),
        reporterName: z.string().trim().max(80).optional(),
      })
      .parse(req.body ?? {});
    await Report.create({
      family: book.family,
      reporterName: data.reporterName ?? '',
      targetType: 'book',
      targetId: String(book._id),
      reason: data.reason ?? 'privacy',
      details: data.details ?? '',
    });
    res.json({ ok: true, message: 'Thank you — our moderators will review this page.' });
  } catch (error: any) {
    res.status(400).json({ error: error?.issues?.[0]?.message ?? 'Could not send that report' });
  }
});

publicRouter.get('/books/:token/pdf', async (req, res) => {
  try {
    const token = tokenOf(String(req.params.token));
    if (!token) return res.status(404).json({ error: 'That shared book was not found' });
    const book = await Book.findOne({ shareToken: token, shared: true });
    if (!book) return res.status(404).json({ error: 'That shared book was not found or is no longer shared' });
    if (book.status !== 'ready') return res.status(409).json({ error: 'This book is still being written' });
    if (!(await bookFileExists(String(book._id)))) {
      return res.status(404).json({ error: 'The PDF for this book is missing' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="storybook-${String(book._id)}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(bookFilePath(String(book._id)));
  } catch {
    res.status(500).json({ error: 'Could not download that shared book' });
  }
});
