import { Router } from 'express';
import { Book } from '../models/Book.js';
import { bookFileExists, bookFilePath, loadBookSections } from '../services/book-files.js';
import { serializePublicBook } from '../services/book-serialize.js';

export const publicRouter = Router();

function tokenOf(value: string) {
  return typeof value === 'string' && /^[a-f0-9]{32,80}$/i.test(value) ? value : '';
}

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

publicRouter.get('/books/:token/pdf', async (req, res) => {
  try {
    const token = tokenOf(req.params.token);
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
