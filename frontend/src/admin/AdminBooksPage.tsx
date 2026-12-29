import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { BookIcon, ChevronDownIcon, SearchIcon, TrashIcon } from '../dashboard/icons';
import {
  AdminApiError,
  adminApi,
  clearAdminToken,
  formatBytes,
  formatDate,
  formatDateTime,
  timeAgo,
  type AdminRecord,
} from './adminApi';
import {
  AdminBadge,
  AdminConfirm,
  AdminEmpty,
  AdminLoading,
  AdminPageHeader,
  AdminStatCard,
} from './components';
import { useAdmin } from './context';

type BookItem = AdminRecord & {
  id: string;
  title: string;
  subtitle: string;
  status: 'compiling' | 'ready' | 'failed';
  error: string;
  pages: number;
  fileSize: number;
  shared: boolean;
  shareToken: string;
  familyId: string;
  familyName: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
};

const PAGE_SIZE = 10;

function statusTone(status: string) {
  if (status === 'ready') return 'success' as const;
  if (status === 'failed') return 'danger' as const;
  return 'warning' as const;
}

function statusLabel(status: string) {
  if (status === 'ready') return 'Ready';
  if (status === 'failed') return 'Failed';
  return 'Compiling';
}

export function AdminBooksPage() {
  const navigate = useNavigate();
  const { toast } = useAdmin();
  const [items, setItems] = useState<BookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<BookItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      else setLoading(true);
      try {
        const payload = await adminApi<{ items: BookItem[] }>('/books');
        setItems(payload.items);
        setError('');
      } catch (err: any) {
        if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
          clearAdminToken();
          void navigate({ to: '/admin/login', replace: true });
          return;
        }
        const message = err?.message ?? 'Could not load memory books.';
        setError(message);
        if (quiet) toast(message, 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [navigate, toast],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const hasCompiling = items.some((book) => book.status === 'compiling');
  useEffect(() => {
    if (!hasCompiling) return;
    const timer = window.setInterval(() => {
      void load(true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [hasCompiling, load]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((book) => {
      if (statusFilter !== 'all' && book.status !== statusFilter) return false;
      if (!query) return true;
      return [book.title, book.subtitle, book.familyName, book.createdByName].some((value) =>
        String(value ?? '').toLowerCase().includes(query),
      );
    });
  }, [items, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const from = filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(currentPage * PAGE_SIZE, filtered.length);

  const rebuild = async (book: BookItem) => {
    if (busyId) return;
    setBusyId(book.id);
    try {
      await adminApi(`/books/${book.id}/rebuild`, { method: 'POST' });
      setItems((current) =>
        current.map((item) => (item.id === book.id ? { ...item, status: 'compiling', error: '' } : item)),
      );
      toast('Rebuilding that memory book');
      await load(true);
    } catch (err: any) {
      if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
        clearAdminToken();
        void navigate({ to: '/admin/login', replace: true });
        return;
      }
      toast(err?.message ?? 'Could not rebuild the book.', 'error');
    } finally {
      setBusyId('');
    }
  };

  const toggleShare = async (book: BookItem) => {
    if (busyId) return;
    setBusyId(book.id);
    try {
      await adminApi(`/books/${book.id}/share`, {
        method: 'PATCH',
        body: JSON.stringify({ shared: !book.shared }),
      });
      toast(!book.shared ? 'Share link enabled' : 'Share link disabled');
      await load(true);
    } catch (err: any) {
      if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
        clearAdminToken();
        void navigate({ to: '/admin/login', replace: true });
        return;
      }
      toast(err?.message ?? 'Could not update sharing.', 'error');
    } finally {
      setBusyId('');
    }
  };

  const copyShareLink = async (book: BookItem) => {
    const url = `${window.location.origin}/share/book/${book.shareToken}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('Share link copied');
    } catch {
      toast('Could not copy the link. Open it instead.', 'error');
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi(`/books/${deleteTarget.id}`, { method: 'DELETE' });
      toast(`“${deleteTarget.title}” deleted`);
      setDeleteTarget(null);
      await load(true);
    } catch (err: any) {
      if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
        clearAdminToken();
        void navigate({ to: '/admin/login', replace: true });
        return;
      }
      toast(err?.message ?? 'Could not delete the book.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <AdminLoading label="Loading memory books…" />;

  if (error && !items.length) {
    return (
      <>
        <AdminPageHeader eyebrow="Operations" title="Memory books" description="Manage every generated family keepsake book." />
        <div className="adm-panel">
          <AdminEmpty
            icon={<BookIcon size={22} />}
            title="Could not load memory books"
            description={error}
            action={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Try again</button>}
          />
        </div>
      </>
    );
  }

  const readyCount = items.filter((book) => book.status === 'ready').length;
  const compilingCount = items.filter((book) => book.status === 'compiling').length;
  const failedCount = items.filter((book) => book.status === 'failed').length;
  const sharedCount = items.filter((book) => book.shared).length;
  const totalFileSize = items.reduce((total, book) => total + Number(book.fileSize || 0), 0);

  return (
    <>
      <AdminPageHeader
        eyebrow="Operations"
        title="Memory books"
        description="Rebuild, share or remove every family memory book. Compiling books refresh automatically."
        actions={
          <button type="button" className="adm-button adm-button-primary" onClick={() => void load(true)} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : 'Refresh data'}
          </button>
        }
      />

      <section className="adm-stats-grid" aria-label="Memory book totals">
        <AdminStatCard
          label="Total books"
          value={items.length}
          hint={`${readyCount} ready · ${compilingCount} compiling · ${failedCount} failed`}
          icon={<BookIcon size={19} />}
          accent
        />
        <AdminStatCard label="Ready to read" value={readyCount} hint={`${sharedCount} shared with a link`} icon={<BookIcon size={19} />} />
        <AdminStatCard label="Compiling" value={compilingCount} hint="Updates automatically every few seconds" icon={<BookIcon size={19} />} />
        <AdminStatCard label="PDF storage" value={formatBytes(totalFileSize)} hint={`${failedCount} needing attention`} icon={<BookIcon size={19} />} />
      </section>

      <section className="adm-table-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <span className="adm-search-wrap">
              <SearchIcon size={17} className="adm-search-icon" />
              <input
                className="adm-search"
                placeholder="Search books, families, authors…"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </span>
            <span className="adm-select-wrap">
              <select
                className="adm-select"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All statuses</option>
                <option value="ready">Ready</option>
                <option value="compiling">Compiling</option>
                <option value="failed">Failed</option>
              </select>
              <ChevronDownIcon size={15} className="adm-select-chevron" />
            </span>
          </div>
          <span className="adm-toolbar-note">
            {filtered.length !== items.length ? `${filtered.length} matching books` : 'All memory books'}
          </span>
        </div>

        {visible.length === 0 ? (
          <AdminEmpty
            icon={<BookIcon size={22} />}
            title={items.length ? 'No matching books' : 'No memory books yet'}
            description={
              items.length
                ? 'Try a different search or status filter.'
                : 'Books created by families from Dashboard → Memory book will appear here.'
            }
          />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Status</th>
                  <th>Details</th>
                  <th>Sharing</th>
                  <th>Updated</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((book) => (
                  <tr key={book.id}>
                    <td>
                      <span className="adm-stack">
                        <strong className="adm-primary-text">{book.title}</strong>
                        <span className="adm-secondary-text">
                          {book.familyName} · by {book.createdByName}
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className="adm-stack">
                        <AdminBadge tone={statusTone(book.status)}>{statusLabel(book.status)}</AdminBadge>
                        {book.status === 'failed' && book.error ? (
                          <span className="adm-secondary-text adm-book-error" title={book.error}>{book.error}</span>
                        ) : null}
                      </span>
                    </td>
                    <td>
                      <span className="adm-secondary-text">
                        {book.pages || 0} pages · {formatBytes(Number(book.fileSize || 0))}
                      </span>
                    </td>
                    <td>
                      <span className="adm-book-share">
                        <AdminBadge tone={book.shared ? 'success' : 'neutral'}>
                          {book.shared ? 'Shared' : 'Private'}
                        </AdminBadge>
                        {book.shared ? (
                          <span className="adm-book-share-links">
                            <button type="button" className="adm-mini-link" onClick={() => void copyShareLink(book)}>
                              Copy link
                            </button>
                            <a
                              className="adm-mini-link"
                              href={`/share/book/${book.shareToken}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Open
                            </a>
                          </span>
                        ) : null}
                      </span>
                    </td>
                    <td title={formatDateTime(book.updatedAt)}>{timeAgo(book.updatedAt) || formatDate(book.updatedAt)}</td>
                    <td className="is-right">
                      <div className="adm-books-actions">
                        <button
                          type="button"
                          className="adm-button adm-button-ghost"
                          disabled={busyId === book.id || book.status === 'compiling'}
                          onClick={() => void rebuild(book)}
                        >
                          {busyId === book.id ? 'Working…' : book.status === 'compiling' ? 'Building…' : 'Rebuild'}
                        </button>
                        <button
                          type="button"
                          className="adm-button adm-button-ghost"
                          disabled={busyId === book.id}
                          onClick={() => void toggleShare(book)}
                        >
                          {book.shared ? 'Make private' : 'Share'}
                        </button>
                        <button
                          type="button"
                          className="adm-icon-button adm-icon-button-danger"
                          onClick={() => setDeleteTarget(book)}
                          aria-label={`Delete ${book.title}`}
                          title="Delete book"
                        >
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 ? (
          <div className="adm-table-footer">
            <span>Showing {from}–{to} of {filtered.length}</span>
            <div className="adm-pager">
              <button
                type="button"
                className="adm-pager-button"
                disabled={currentPage <= 1}
                onClick={() => setPage(Math.max(1, currentPage - 1))}
              >
                Previous
              </button>
              <span>{currentPage} / {totalPages}</span>
              <button
                type="button"
                className="adm-pager-button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <AdminConfirm
        open={Boolean(deleteTarget)}
        title="Delete memory book?"
        message={
          deleteTarget
            ? `You are about to delete “${deleteTarget.title}” from ${deleteTarget.familyName}. The PDF and share link will stop working permanently.`
            : ''
        }
        busy={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void remove()}
      />
    </>
  );
}
