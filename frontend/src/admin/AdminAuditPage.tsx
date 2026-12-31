import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { ChevronDownIcon, SearchIcon, ShieldIcon } from '../dashboard/icons';
import {
  AdminApiError,
  adminApi,
  clearAdminToken,
  formatDateTime,
  timeAgo,
} from './adminApi';
import {
  AdminBadge,
  AdminEmpty,
  AdminLoading,
  AdminPageHeader,
  AdminStatCard,
  type BadgeTone,
} from './components';
import { useAdmin } from './context';

type AuditItem = {
  id: string;
  adminEmail: string;
  adminName: string;
  action: string;
  entityType: string;
  entityId: string;
  label: string;
  details: Record<string, unknown>;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  method: string;
  path: string;
  statusCode: number;
  createdAt: string;
};

const ACTION_LABELS: Record<string, string> = {
  login: 'Signed in',
  logout: 'Signed out',
  create: 'Created',
  update: 'Updated',
  delete: 'Deleted',
  update_storage: 'Storage limit changed',
  impersonate: 'Signed in as user',
  force_logout: 'Force logout',
  suspend: 'Suspended account',
  unsuspend: 'Reactivated account',
  rebuild: 'Rebuilt book',
  share: 'Changed sharing',
  answer: 'Answered',
  refund: 'Issued refund',
  reset_password: 'Reset password',
  extend_trial: 'Extended trial',
  support_note: 'Support note',
  approve: 'Approved',
  reject: 'Rejected',
  replay: 'Replayed webhook',
};

function formatValue(value: unknown) {
  if (value === undefined) return '—';
  if (value === null) return 'null';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function diffRows(item: AuditItem) {
  if (!item.before && !item.after) return [];
  const before = item.before ?? {};
  const after = item.after ?? {};
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  return keys
    .filter((key) => formatValue(before[key]) !== formatValue(after[key]))
    .map((key) => ({ key, before: formatValue(before[key]), after: formatValue(after[key]) }));
}

function downloadAuditCsv(params: { from: string; to: string; adminEmail: string }) {
  const query = new URLSearchParams({ format: 'csv' });
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  if (params.adminEmail) query.set('adminEmail', params.adminEmail);
  const token = window.localStorage.getItem('zippix.admin.token');
  return fetch(`/api/admin/audit-log?${query.toString()}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    .then(async (response) => {
      if (!response.ok) throw new Error('Could not export the audit log');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
}

function actionLabel(action: string) {
  return ACTION_LABELS[action] ?? action.replace(/_/g, ' ');
}

function actionTone(action: string): BadgeTone {
  if (action === 'delete' || action === 'suspend' || action === 'force_logout') return 'danger';
  if (action === 'create' || action === 'impersonate' || action === 'update_storage') return 'accent';
  if (action === 'rebuild' || action === 'share') return 'success';
  if (action === 'update' || action === 'answer') return 'neutral';
  return 'warning';
}

function detailSummary(details: Record<string, unknown>) {
  const entries = Object.entries(details ?? {}).filter(([, value]) => value !== '' && value !== null && value !== undefined);
  if (!entries.length) return '';
  return entries
    .slice(0, 4)
    .map(([key, value]) => `${key}: ${typeof value === 'boolean' ? (value ? 'yes' : 'no') : String(value)}`)
    .join(' · ');
}

const PAGE_SIZE = 15;

export function AdminAuditPage() {
  const navigate = useNavigate();
  const { toast } = useAdmin();
  const [items, setItems] = useState<AuditItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [adminFilter, setAdminFilter] = useState('');
  const [expandedId, setExpandedId] = useState('');

  const load = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams();
        if (fromDate) params.set('from', fromDate);
        if (toDate) params.set('to', toDate);
        if (adminFilter.trim()) params.set('adminEmail', adminFilter.trim());
        const payload = await adminApi<{ items: AuditItem[] }>(`/audit-log${params.toString() ? `?${params.toString()}` : ''}`);
        setItems(payload.items);
        setError('');
      } catch (err: any) {
        if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
          clearAdminToken();
          void navigate({ to: '/admin/login', replace: true });
          return;
        }
        const message = err?.message ?? 'Could not load the audit log.';
        setError(message);
        if (quiet) toast(message, 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [navigate, toast, fromDate, toDate, adminFilter],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [fromDate, toDate, adminFilter, load]);

  const actions = useMemo(() => Array.from(new Set(items.map((item) => item.action))).sort(), [items]);
  const entities = useMemo(() => Array.from(new Set(items.map((item) => item.entityType))).sort(), [items]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (actionFilter !== 'all' && item.action !== actionFilter) return false;
      if (entityFilter !== 'all' && item.entityType !== entityFilter) return false;
      if (!query) return true;
      return [
        item.adminName,
        item.adminEmail,
        item.action,
        item.entityType,
        item.entityId,
        item.label,
        item.path,
        detailSummary(item.details),
      ].some((value) => String(value ?? '').toLowerCase().includes(query));
    });
  }, [items, search, actionFilter, entityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const from = filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(currentPage * PAGE_SIZE, filtered.length);

  if (loading) return <AdminLoading label="Loading the audit log…" />;

  if (error && !items.length) {
    return (
      <>
        <AdminPageHeader
          eyebrow="Operations"
          title="Audit log"
          description="A permanent trail of every change made from the admin panel."
        />
        <div className="adm-panel">
          <AdminEmpty
            icon={<ShieldIcon size={22} />}
            title="Could not load the audit log"
            description={error}
            action={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Try again</button>}
          />
        </div>
      </>
    );
  }

  const adminCount = new Set(items.map((item) => item.adminEmail)).size;
  const deleteCount = items.filter((item) => item.action === 'delete' || item.action === 'suspend').length;
  const supportCount = items.filter((item) => ['impersonate', 'force_logout', 'suspend', 'unsuspend'].includes(item.action)).length;

  return (
    <>
      <AdminPageHeader
        eyebrow="Operations"
        title="Audit log"
        description="Every successful create, update, delete and support action made by administrators."
        actions={
          <button type="button" className="adm-button adm-button-primary" onClick={() => void load(true)} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : 'Refresh log'}
          </button>
        }
      />

      <section className="adm-stats-grid" aria-label="Audit totals">
        <AdminStatCard
          label="Recorded actions"
          value={items.length}
          hint="Latest 300 entries"
          icon={<ShieldIcon size={19} />}
          accent
        />
        <AdminStatCard label="Administrators" value={adminCount} hint="Distinct admin accounts seen in the log" icon={<ShieldIcon size={19} />} />
        <AdminStatCard label="Support actions" value={supportCount} hint="Impersonation, force logout & suspensions" icon={<ShieldIcon size={19} />} />
        <AdminStatCard label="Destructive actions" value={deleteCount} hint="Deletions and suspensions" icon={<ShieldIcon size={19} />} />
      </section>

      <section className="adm-table-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <span className="adm-search-wrap">
              <SearchIcon size={17} className="adm-search-icon" />
              <input
                className="adm-search"
                placeholder="Search admin, record, path…"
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
                value={actionFilter}
                onChange={(event) => {
                  setActionFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All actions</option>
                {actions.map((action) => (
                  <option key={action} value={action}>{actionLabel(action)}</option>
                ))}
              </select>
              <ChevronDownIcon size={15} className="adm-select-chevron" />
            </span>
            <span className="adm-select-wrap">
              <select
                className="adm-select"
                value={entityFilter}
                onChange={(event) => {
                  setEntityFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All record types</option>
                {entities.map((entity) => (
                  <option key={entity} value={entity}>{entity.replace(/-/g, ' ')}</option>
                ))}
              </select>
              <ChevronDownIcon size={15} className="adm-select-chevron" />
            </span>
          </div>
          <span className="adm-toolbar-note">
            {filtered.length !== items.length ? `${filtered.length} matching entries` : `${items.length} entries`}
          </span>
        </div>
        <div className="feat-row" style={{ margin: '10px 0 4px' }}>
          <label className="feat-label" style={{ maxWidth: 160 }}>From<input className="feat-input" type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPage(1); }} /></label>
          <label className="feat-label" style={{ maxWidth: 160 }}>To<input className="feat-input" type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setPage(1); }} /></label>
          <label className="feat-label" style={{ maxWidth: 230 }}>Admin email<input className="feat-input" value={adminFilter} onChange={(event) => { setAdminFilter(event.target.value); setPage(1); }} placeholder="Filter by admin email" /></label>
          <button
            type="button"
            className="adm-button adm-button-ghost"
            onClick={() => {
              void downloadAuditCsv({ from: fromDate, to: toDate, adminEmail: adminFilter.trim() }).catch((err) => toast(err instanceof Error ? err.message : 'Export failed', 'error'));
            }}
          >
            Export CSV
          </button>
        </div>

        {visible.length === 0 ? (
          <AdminEmpty
            icon={<ShieldIcon size={22} />}
            title={items.length ? 'No matching entries' : 'No admin activity recorded yet'}
            description={
              items.length
                ? 'Try a different search or filter.'
                : 'Changes made from the admin panel will be recorded here.'
            }
          />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Admin</th>
                  <th>Action</th>
                  <th>Record</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => {
                  const summary = detailSummary(item.details);
                  const diff = diffRows(item);
                  const expanded = expandedId === item.id;
                  return (
                    <tr key={item.id}>
                      <td>
                        <span className="adm-stack">
                          <strong className="adm-primary-text">{timeAgo(item.createdAt) || formatDateTime(item.createdAt)}</strong>
                          <span className="adm-secondary-text">{formatDateTime(item.createdAt)}</span>
                        </span>
                      </td>
                      <td>
                        <span className="adm-stack">
                          <strong className="adm-primary-text">{item.adminName || 'Administrator'}</strong>
                          <span className="adm-secondary-text">{item.adminEmail}</span>
                        </span>
                      </td>
                      <td>
                        <AdminBadge tone={actionTone(item.action)}>{actionLabel(item.action)}</AdminBadge>
                      </td>
                      <td>
                        <span className="adm-stack">
                          <strong className="adm-primary-text">{item.label || item.entityType.replace(/-/g, ' ')}</strong>
                          <span className="adm-secondary-text">
                            {item.entityType}
                            {item.entityId ? ` · ${item.entityId.slice(-6)}` : ''}
                          </span>
                        </span>
                      </td>
                      <td>
                        {summary ? (
                          <span className="adm-secondary-text adm-audit-details">{summary}</span>
                        ) : (
                          <span className="adm-muted">—</span>
                        )}
                        {item.before || item.after ? (
                          <div style={{ marginTop: 6 }}>
                            <button type="button" className="adm-button adm-button-ghost" onClick={() => setExpandedId(expanded ? '' : item.id)}>
                              {expanded ? 'Hide diff' : `View diff${diff.length ? ` (${diff.length})` : ''}`}
                            </button>
                            {expanded ? (
                              diff.length ? (
                                <table className="feat-table" style={{ marginTop: 8 }}>
                                  <thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
                                  <tbody>
                                    {diff.map((row) => (
                                      <tr key={row.key}>
                                        <td><strong>{row.key}</strong></td>
                                        <td style={{ color: '#be123c', wordBreak: 'break-word' }}>{row.before}</td>
                                        <td style={{ color: '#047857', wordBreak: 'break-word' }}>{row.after}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              ) : (
                                <p className="feat-muted" style={{ margin: '6px 0 0' }}>No scalar field changes were captured for this record.</p>
                              )
                            ) : null}
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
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
    </>
  );
}
