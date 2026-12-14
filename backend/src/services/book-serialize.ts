import type { BookSections } from './book.js';

/** List and card responses only need the summary fields. */
export function serializeBook(book: any) {
  return {
    id: String(book._id),
    title: book.title,
    subtitle: book.subtitle ?? '',
    status: book.status,
    error: book.error ?? '',
    pages: book.pages ?? 0,
    fileSize: book.fileSize ?? 0,
    shared: Boolean(book.shared),
    shareToken: book.shareToken,
    stats: book.stats ?? null,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  };
}

/** Public pages expose the content, but never internal ids or ownership data. */
export function serializePublicBook(book: any, sections: BookSections | null) {
  return {
    title: book.title,
    subtitle: book.subtitle ?? '',
    status: book.status,
    pages: book.pages ?? 0,
    createdAt: book.createdAt,
    sections,
  };
}
