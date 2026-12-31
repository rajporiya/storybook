import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { Book } from '../models/Book.js';
import { ensureFamily } from './family-helpers.js';
import { buildBookSections } from '../services/book.js';
import { renderBookPdf } from '../services/pdf.js';
import { bookFileExists, bookFilePath, loadBookSections, removeBookFiles, saveBookFile, saveBookSections } from '../services/book-files.js';
import { serializeBook } from '../services/book-serialize.js';
import { notifyFamily } from '../services/notifications.js';
import { env } from '../config/env.js';
import { qrDataUrl } from '../services/qr.js';

export const booksRouter = Router();

const bookOptions = z.object({
  title: z.string().trim().min(2, 'Give the book a title').max(120).optional(),
  subtitle: z.string().trim().max(160).optional(),
  groupBy: z.enum(['year', 'author']).default('year'),
  includeQuestions: z.boolean().default(true),
  includeLovedOnes: z.boolean().default(true),
  includeVoice: z.boolean().default(true),
  useAi: z.boolean().default(true),
});

const shareSchema = z.object({ shared: z.boolean() });

async function context(req: Request) {
  if (!req.userId) return null;
  const user = await User.findById(req.userId);
  if (!user) return null;
  const family = await ensureFamily(user as any);
  return { user, family };
}

function canManage(ctx: { user: any; family: any }, createdBy: unknown) {
  return String(createdBy) === String(ctx.user._id) || String(ctx.family.owner) === String(ctx.user._id);
}

function handleError(res: Response, error: unknown, fallback: string) {
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: error.issues[0]?.message ?? fallback });
    return;
  }
  console.error('Book request failed', error);
  if (!res.headersSent) res.status(500).json({ error: fallback });
}

/**
 * Rendering happens after the HTTP response so the composer stays instant.
 * The client polls `GET /family/books` until the status becomes `ready`.
 */
export async function generateBook(bookId: string) {
  const book = await Book.findById(bookId).catch(() => null);
  if (!book) return;

  try {
    const family = await Family.findById(book.family);
    if (!family) throw new Error('That family could not be found');

    const sections = await buildBookSections(family, {
      title: book.title,
      subtitle: book.subtitle,
      options: book.options,
    });

    const shareUrl = `${env.appUrl.replace(/\/$/, '')}/share/book/${book.shareToken}`;
    const { buffer, pages } = renderBookPdf(sections, { shareUrl });
    const fileSize = await saveBookFile(String(book._id), buffer);
    await saveBookSections(String(book._id), sections);

    book.status = 'ready';
    book.error = '';
    book.pages = pages;
    book.fileSize = fileSize;
    book.stats = sections.stats;
    book.updatedAt = new Date();
    await book.save();

    await notifyFamily(family, {
      excludeUserId: String(book.createdBy),
      actor: book.createdBy,
      type: 'book',
      title: 'A new Memory Book is ready',
      body: book.title,
      link: '/dashboard/memory-book',
    }).catch(() => {});
  } catch (error: any) {
    book.status = 'failed';
    book.error = String(error?.message ?? 'The book could not be made').slice(0, 600);
    book.updatedAt = new Date();
    await book.save().catch(() => {});
  }
}

booksRouter.get('/', async (req, res) => {
  try {
    const ctx = await context(req);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });

    // A server restart in the middle of a build would otherwise leave a book
    // "compiling" forever, so let the bookshelf age out stuck builds.
    await Book.updateMany(
      {
        family: ctx.family._id,
        status: 'compiling',
        updatedAt: { $lt: new Date(Date.now() - 5 * 60 * 1000) },
      },
      {
        $set: {
          status: 'failed',
          error: 'The build stopped before it finished. Try again to rebuild this book.',
          updatedAt: new Date(),
        },
      },
    );

    const books = await Book.find({ family: ctx.family._id }).sort({ createdAt: -1 }).limit(40);
    res.json({ books: books.map((book) => serializeBook(book)) });
  } catch (error) {
    handleError(res, error, 'Could not load your memory books');
  }
});

booksRouter.post('/', async (req, res) => {
  try {
    const ctx = await context(req);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });

    const data = bookOptions.parse(req.body ?? {});
    const title = (data.title?.trim() || `${ctx.family.name}: A Family Story`).slice(0, 120);
    const subtitle = (data.subtitle?.trim() || 'The memories, voices and moments we want to keep.').slice(0, 160);

    const book = await Book.create({
      family: ctx.family._id,
      createdBy: ctx.user._id,
      title,
      subtitle,
      status: 'compiling',
      options: {
        groupBy: data.groupBy,
        includeQuestions: data.includeQuestions,
        includeLovedOnes: data.includeLovedOnes,
        includeVoice: data.includeVoice,
        useAi: data.useAi,
      },
      shared: true,
      shareToken: crypto.randomBytes(24).toString('hex'),
    });

    res.status(202).json({ book: serializeBook(book) });
    void generateBook(String(book._id));
  } catch (error) {
    handleError(res, error, 'Could not start your memory book');
  }
});

booksRouter.get('/:id', async (req, res) => {
  try {
    const ctx = await context(req);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const book = await Book.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!book) return res.status(404).json({ error: 'That memory book was not found' });
    const sections = await loadBookSections(String(book._id));
    res.json({ book: { ...serializeBook(book), sections } });
  } catch (error) {
    handleError(res, error, 'Could not load that memory book');
  }
});

booksRouter.get('/:id/pdf', async (req, res) => {
  try {
    const ctx = await context(req);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const book = await Book.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!book) return res.status(404).json({ error: 'That memory book was not found' });
    if (book.status !== 'ready') return res.status(409).json({ error: 'This book is still being written' });
    if (!(await bookFileExists(String(book._id)))) {
      return res.status(404).json({ error: 'The PDF for this book is missing. Try rebuilding it.' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${req.query.download ? 'attachment' : 'inline'}; filename="storybook-${String(book._id)}.pdf"`,
    );
    res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');
    res.sendFile(bookFilePath(String(book._id)));
  } catch (error) {
    handleError(res, error, 'Could not download that book');
  }
});

booksRouter.get('/:id/qr', async (req, res) => {
  try {
    const ctx = await context(req);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const book = await Book.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!book) return res.status(404).json({ error: 'That memory book was not found' });
    if (!book.shared) return res.status(409).json({ error: 'Turn on sharing for this book to get a QR code' });
    const origin = String(req.headers.origin ?? env.appUrl).replace(/\/$/, '');
    const url = `${origin}/share/book/${book.shareToken}`;
    res.json({
      url,
      qr: await qrDataUrl(url),
      chapterUrls: Array.from({ length: 12 }, (_, index) => `${url}#chapter-${index}`),
    });
  } catch (error) {
    handleError(res, error, 'Could not make a QR code for that book');
  }
});

booksRouter.patch('/:id/share', async (req, res) => {
  try {
    const ctx = await context(req);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const { shared } = shareSchema.parse(req.body);
    const book = await Book.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!book) return res.status(404).json({ error: 'That memory book was not found' });
    if (!canManage(ctx, book.createdBy)) {
      return res.status(403).json({ error: 'Only the person who made this book (or the family head) can change sharing' });
    }

    if (shared && !book.shared) book.shareToken = crypto.randomBytes(24).toString('hex');
    book.shared = shared;
    book.updatedAt = new Date();
    await book.save();
    res.json({ book: serializeBook(book) });
  } catch (error) {
    handleError(res, error, 'Could not update sharing for that book');
  }
});

booksRouter.post('/:id/rebuild', async (req, res) => {
  try {
    const ctx = await context(req);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const book = await Book.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!book) return res.status(404).json({ error: 'That memory book was not found' });
    if (!canManage(ctx, book.createdBy)) {
      return res.status(403).json({ error: 'Only the person who made this book (or the family head) can rebuild it' });
    }
    if (book.status === 'compiling') return res.status(409).json({ error: 'This book is already being written' });

    book.status = 'compiling';
    book.error = '';
    book.updatedAt = new Date();
    await book.save();

    res.json({ book: serializeBook(book) });
    void generateBook(String(book._id));
  } catch (error) {
    handleError(res, error, 'Could not rebuild that book');
  }
});

booksRouter.delete('/:id', async (req, res) => {
  try {
    const ctx = await context(req);
    if (!ctx) return res.status(401).json({ error: 'Please log in to continue' });
    const book = await Book.findOne({ _id: req.params.id as any, family: ctx.family._id });
    if (!book) return res.status(404).json({ error: 'That memory book was not found' });
    if (!canManage(ctx, book.createdBy)) {
      return res.status(403).json({ error: 'Only the person who made this book (or the family head) can delete it' });
    }

    await removeBookFiles(String(book._id));
    await book.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, 'Could not delete that book');
  }
});
