import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BookSections } from './book.js';

/**
 * Books are rendered to disk rather than stored in MongoDB. The folder lives
 * beside `src`/`dist` so the same path works in development and after a build.
 * Each book has a PDF (the deliverable) and a JSON snapshot (the content the
 * web reader and public share page render, including photo data URLs).
 */
const STORAGE_DIR = fileURLToPath(new URL('../../storage/books', import.meta.url));

export function bookFilePath(id: string) {
  return path.join(STORAGE_DIR, `${id}.pdf`);
}

function sectionsFilePath(id: string) {
  return path.join(STORAGE_DIR, `${id}.json`);
}

export async function saveBookFile(id: string, buffer: Buffer) {
  await fs.mkdir(STORAGE_DIR, { recursive: true });
  await fs.writeFile(bookFilePath(id), buffer);
  return buffer.length;
}

export async function saveBookSections(id: string, sections: BookSections) {
  await fs.mkdir(STORAGE_DIR, { recursive: true });
  await fs.writeFile(sectionsFilePath(id), JSON.stringify(sections));
}

export async function loadBookSections(id: string): Promise<BookSections | null> {
  try {
    const raw = await fs.readFile(sectionsFilePath(id), 'utf8');
    return JSON.parse(raw) as BookSections;
  } catch {
    return null;
  }
}

export async function bookFileExists(id: string) {
  try {
    await fs.access(bookFilePath(id));
    return true;
  } catch {
    return false;
  }
}

export async function removeBookFiles(id: string) {
  await Promise.all(
    [bookFilePath(id), sectionsFilePath(id)].map((file) => fs.unlink(file).catch(() => undefined)),
  );
}
