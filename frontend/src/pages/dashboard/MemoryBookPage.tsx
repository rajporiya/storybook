import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import {
  api,
  downloadBookPdf,
  relativeTime,
  type BookGroupBy,
  type BookStatus,
  type MemoryBook,
} from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { EmptyState, Field, Modal, PageHeader, Spinner, Toggle } from '../../dashboard/components';
import {
  CopyIcon,
  DownloadIcon,
  LinkIcon,
  LockIcon,
  PlusIcon,
  SparkleIcon,
  StoriesIcon,
  TrashIcon,
  UnlockIcon,
} from '../../dashboard/icons';
import '../memory-book.css';

function BookStatusPill({ status }: { status: BookStatus }) {
  const label = status === 'ready' ? 'Ready' : status === 'failed' ? 'Needs another try' : 'Writing';
  return <span className={`book-status book-status-${status}`}>{label}</span>;
}

function fileSizeLabel(bytes: number) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MemoryBookPage() {
  const { overview, toast } = useDashboard();
  const [books, setBooks] = useState<MemoryBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [groupBy, setGroupBy] = useState<BookGroupBy>('year');
  const [includeQuestions, setIncludeQuestions] = useState(true);
  const [includeLovedOnes, setIncludeLovedOnes] = useState(true);
  const [includeVoice, setIncludeVoice] = useState(true);
  const [useAi, setUseAi] = useState(true);
  const [qrModal, setQrModal] = useState<{ book: MemoryBook; qr: string; url: string } | null>(null);
  const [qrBusy, setQrBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const payload = await api<{ books: MemoryBook[] }>('/family/books');
      setBooks(payload.books);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load your memory books');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const pending = books.some((book) => book.status === 'compiling');
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => {
      void api<{ books: MemoryBook[] }>('/family/books')
        .then((payload) => setBooks(payload.books))
        .catch(() => undefined);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [pending]);

  const openCreate = () => {
    setTitle(`${overview?.family.name ?? 'Our family'}: A Family Story`);
    setSubtitle('The memories, voices and moments we want to keep.');
    setGroupBy('year');
    setIncludeQuestions(true);
    setIncludeLovedOnes(true);
    setIncludeVoice(true);
    setUseAi(true);
    setFormOpen(true);
  };

  const createBook = async (event: FormEvent) => {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const payload = await api<{ book: MemoryBook }>('/family/books', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          subtitle: subtitle.trim(),
          groupBy,
          includeQuestions,
          includeLovedOnes,
          includeVoice,
          useAi,
        }),
      });
      setBooks((current) => [payload.book, ...current]);
      setFormOpen(false);
      toast('Your book is being written. This page updates when it is ready.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not start your book');
    } finally {
      setCreating(false);
    }
  };

  const copyLink = async (book: MemoryBook) => {
    const url = `${window.location.origin}/share/book/${book.shareToken}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('Share link copied');
    } catch {
      window.prompt('Copy this link', url);
    }
  };

  const showQr = async (book: MemoryBook) => {
    if (qrBusy) return;
    setQrBusy(book.id);
    try {
      const payload = await api<{ qr: string; url: string }>(`/family/books/${book.id}/qr`);
      setQrModal({ book, qr: payload.qr, url: payload.url });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not make a QR code for that book');
    } finally {
      setQrBusy('');
    }
  };

  const toggleSharing = async (book: MemoryBook) => {
    if (busyId) return;
    setBusyId(book.id);
    try {
      const payload = await api<{ book: MemoryBook }>(`/family/books/${book.id}/share`, {
        method: 'PATCH',
        body: JSON.stringify({ shared: !book.shared }),
      });
      setBooks((current) => current.map((entry) => (entry.id === book.id ? payload.book : entry)));
      toast(payload.book.shared ? 'Anyone with the link can now read this book' : 'The share link is turned off');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not change sharing');
    } finally {
      setBusyId('');
    }
  };

  const download = async (book: MemoryBook) => {
    if (busyId) return;
    setBusyId(book.id);
    try {
      await downloadBookPdf(book);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not download that book');
    } finally {
      setBusyId('');
    }
  };

  const rebuild = async (book: MemoryBook) => {
    if (busyId) return;
    setBusyId(book.id);
    try {
      await api(`/family/books/${book.id}/rebuild`, { method: 'POST' });
      setBooks((current) =>
        current.map((entry) => (entry.id === book.id ? { ...entry, status: 'compiling', error: '' } : entry)),
      );
      toast('Rebuilding your book with the latest memories');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not rebuild that book');
    } finally {
      setBusyId('');
    }
  };

  const remove = async (book: MemoryBook) => {
    if (busyId) return;
    if (!window.confirm(`Delete “${book.title}”? The PDF and its share link will stop working.`)) return;
    setBusyId(book.id);
    try {
      await api(`/family/books/${book.id}`, { method: 'DELETE' });
      setBooks((current) => current.filter((entry) => entry.id !== book.id));
      toast('Book deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that book');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="dash-page book-page">
      <PageHeader
        eyebrow="Keep it forever"
        title="Memory books"
        description="Turn the family’s memories, questions and loved ones into a real book you can read, share and download as a PDF."
        actions={
          <button type="button" className="dash-button dash-button-primary" onClick={openCreate}>
            <PlusIcon size={17} />
            Create a book
          </button>
        }
      />

      <div className="book-feature-strip">
        <span className="book-feature-icon"><StoriesIcon size={18} /></span>
        <div>
          <strong>A keepsake, not another feed.</strong>
          <p>
            Chapters are arranged chronologically, question answers become their own section, and AI can write a
            short introduction when a provider is configured. Rebuild any time to include new memories.
          </p>
        </div>
        <span className="book-feature-pill"><SparkleIcon size={13} /> PDF + share link</span>
      </div>

      {loading ? (
        <Spinner label="Opening your bookshelf…" />
      ) : books.length ? (
        <div className="book-grid">
          {books.map((book) => {
            const ready = book.status === 'ready';
            const busy = busyId === book.id;
            return (
              <article className="book-card" key={book.id}>
                <div className="book-cover-art" aria-hidden="true">
                  <span className="book-cover-kicker">STORYBOOK · FAMILY EDITION</span>
                  <strong>{book.title}</strong>
                  <span className="book-cover-rule" />
                  <em>{overview?.family.name ?? 'Our family'}</em>
                </div>

                <div className="book-card-body">
                  <div className="book-card-head">
                    <h3>{book.title}</h3>
                    <BookStatusPill status={book.status} />
                  </div>
                  {book.subtitle ? <p className="book-subtitle">{book.subtitle}</p> : null}

                  <div className="book-meta">
                    {book.stats ? (
                      <>
                        <span>{book.stats.memories} memories</span>
                        <span>{book.stats.chapters} chapters</span>
                        {book.stats.photos ? <span>{book.stats.photos} photos</span> : null}
                      </>
                    ) : (
                      <span>Gathering the family’s pages…</span>
                    )}
                    {ready && book.pages ? <span>{book.pages} pages</span> : null}
                    {ready && book.fileSize ? <span>{fileSizeLabel(book.fileSize)}</span> : null}
                  </div>

                  {book.status === 'compiling' ? (
                    <div className="book-writing">
                      <span className="dash-spinner" aria-hidden="true" />
                      <span>Writing, laying out pages and attaching photos…</span>
                    </div>
                  ) : null}

                  {book.status === 'failed' ? (
                    <div className="book-error">
                      <strong>The book could not be finished.</strong>
                      <p>{book.error || 'Please try again.'}</p>
                      <button type="button" className="dash-button dash-button-small dash-button-ghost" onClick={() => void rebuild(book)} disabled={busy}>
                        Try again
                      </button>
                    </div>
                  ) : null}

                  <div className="book-actions">
                    {ready ? (
                      <>
                        <button type="button" className="book-action book-action-primary" onClick={() => void download(book)} disabled={busy}>
                          <DownloadIcon size={15} />
                          {busy ? 'Preparing…' : 'PDF'}
                        </button>
                        <Link
                          to="/share/book/$token"
                          params={{ token: book.shareToken }}
                          className="book-action"
                          target="_blank"
                        >
                          <StoriesIcon size={15} />
                          Read
                        </Link>
                      </>
                    ) : null}

                    <button type="button" className="book-action" onClick={() => void copyLink(book)} disabled={!book.shared}>
                      <LinkIcon size={15} />
                      Copy link
                    </button>

                    {book.shared ? (
                      <button type="button" className="book-action" onClick={() => void showQr(book)} disabled={qrBusy === book.id}>
                        <SparkleIcon size={15} />
                        {qrBusy === book.id ? 'Making QR…' : 'Audio QR'}
                      </button>
                    ) : null}

                    <button type="button" className="book-action" onClick={() => void toggleSharing(book)} disabled={busy}>
                      {book.shared ? <LockIcon size={15} /> : <UnlockIcon size={15} />}
                      {book.shared ? 'Make private' : 'Share'}
                    </button>
                  </div>

                  <div className="book-card-foot">
                    <small>
                      {book.shared ? <><CopyIcon size={12} /> Anyone with the link can read it</> : 'Private to you and the family head'}
                      {' · '}
                      Updated {relativeTime(book.updatedAt)}
                    </small>
                    <button
                      type="button"
                      className="book-trash"
                      aria-label={`Delete ${book.title}`}
                      onClick={() => void remove(book)}
                      disabled={busy}
                    >
                      <TrashIcon size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<StoriesIcon size={26} />}
          title="Your first book is waiting"
          text="Once the family has a few memories, StoryBook can gather them into chapters, add a cover and turn everything into a PDF."
          action={
            <button type="button" className="dash-button dash-button-primary" onClick={openCreate}>
              <PlusIcon size={17} />
              Create the first book
            </button>
          }
        />
      )}

      <p className="dash-footnote">
        Books are snapshots: they keep the memories that existed when they were made. Rebuild after adding new ones.
      </p>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Create a memory book"
        subtitle="Choose what goes in. It takes a few seconds to gather the pages."
        wide
        footer={
          <>
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setFormOpen(false)}>
              Cancel
            </button>
            <button form="book-create-form" type="submit" className="dash-button dash-button-primary" disabled={creating}>
              {creating ? 'Starting…' : 'Create my book'}
            </button>
          </>
        }
      >
        <form id="book-create-form" className="dash-form" onSubmit={(event) => void createBook(event)}>
          <Field label="Book title">
            <input
              className="dash-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              minLength={2}
              required
            />
          </Field>
          <Field label="Subtitle" optional>
            <input
              className="dash-input"
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              maxLength={160}
            />
          </Field>

          <div className="book-form-group">
            <span className="dash-field-label">Arrange chapters by</span>
            <div className="dash-segmented" role="tablist" aria-label="Chapter grouping">
              <button type="button" role="tab" aria-selected={groupBy === 'year'} className={groupBy === 'year' ? 'is-active' : ''} onClick={() => setGroupBy('year')}>
                Year
              </button>
              <button type="button" role="tab" aria-selected={groupBy === 'author'} className={groupBy === 'author' ? 'is-active' : ''} onClick={() => setGroupBy('author')}>
                Family member
              </button>
            </div>
            <span className="dash-field-hint">
              {groupBy === 'year'
                ? 'Chapters follow the year each memory was added, oldest first.'
                : 'Each person gets a chapter of the stories they told.'}
            </span>
          </div>

          <div className="book-toggle-list">
            <Toggle checked={includeQuestions} onChange={setIncludeQuestions} label="Include questions & answers" />
            <Toggle checked={includeLovedOnes} onChange={setIncludeLovedOnes} label="Include loved ones profiles" />
            <Toggle checked={includeVoice} onChange={setIncludeVoice} label="Include voice notes (transcripts + QR audio codes)" />
            <Toggle checked={useAi} onChange={setUseAi} label="AI-written foreword and chapter introductions" />
          </div>

          <p className="book-share-note">
            A private, unguessable share link is created automatically. QR codes printed on the cover, each chapter and every voice note open the public audio edition so family can listen on any phone.
          </p>
        </form>
      </Modal>

      <Modal
        open={Boolean(qrModal)}
        onClose={() => setQrModal(null)}
        title="QR audio edition"
        subtitle={qrModal ? `Scan with a phone camera to open “${qrModal.book.title}” — chapters and voice notes play right on the page.` : ''}
      >
        {qrModal ? (
          <div className="feat-stack" style={{ justifyItems: 'center', textAlign: 'center' }}>
            <img className="feat-qr" src={qrModal.qr} alt="QR code for the audio edition" />
            <p className="feat-muted" style={{ margin: 0 }}>
              This same QR is printed inside the PDF: on the cover, at the start of each chapter, and beside every voice note transcript.
            </p>
            <div className="feat-link-box" style={{ width: '100%' }}>
              <code>{qrModal.url}</code>
            </div>
            <div className="feat-row" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="feat-btn feat-btn-primary feat-btn-sm"
                onClick={() => {
                  void navigator.clipboard.writeText(qrModal.url).then(() => toast('Audio link copied'), () => window.prompt('Copy this link', qrModal.url));
                }}
              >
                <CopyIcon size={13} /> Copy audio link
              </button>
              <a className="feat-btn feat-btn-sm feat-btn-ghost" href={qrModal.url} target="_blank" rel="noreferrer">Preview audio page</a>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
