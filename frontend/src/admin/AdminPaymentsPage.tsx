import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { ChevronDownIcon, CreditCardIcon, SearchIcon } from '../dashboard/icons';
import {
  AdminApiError,
  adminApi,
  clearAdminToken,
  formatDate,
  formatDateTime,
  formatMoney,
  type AdminRecord,
} from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader, AdminStatCard } from './components';
import { useAdmin } from './context';

type PaymentSummary = {
  currency: string;
  totalRevenue: number;
  thisMonthRevenue: number;
  paidCount: number;
  pendingCount: number;
  signupCount: number;
  upgradeCount: number;
};

type MonthlyRevenue = { label: string; revenue: number; count: number };

type PaymentsPayload = {
  summary: PaymentSummary;
  monthly: MonthlyRevenue[];
  items: AdminRecord[];
};

const PAGE_SIZE = 10;

export function AdminPaymentsPage() {
  const navigate = useNavigate();
  const { toast } = useAdmin();
  const [data, setData] = useState<PaymentsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [page, setPage] = useState(1);

  const load = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const payload = await adminApi<PaymentsPayload>('/payments');
        setData(payload);
      } catch (err: any) {
        if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
          clearAdminToken();
          void navigate({ to: '/admin/login', replace: true });
          return;
        }
        setError(err?.message ?? 'Could not load payments.');
        if (quiet) toast(err?.message ?? 'Could not refresh payments.', 'error');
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

  const filtered = useMemo(() => {
    if (!data) return [];
    const query = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (!query) return true;
      return [
        item.orderId,
        item.paymentId,
        item.userName,
        item.userEmail,
        item.familyName,
        item.kind,
        item.status,
      ].some((value) => String(value ?? '').toLowerCase().includes(query));
    });
  }, [data, search, statusFilter, kindFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const from = filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(currentPage * PAGE_SIZE, filtered.length);

  const maxRevenue = useMemo(() => {
    if (!data) return 1;
    return Math.max(1, ...data.monthly.map((month) => month.revenue));
  }, [data]);

  if (loading) return <AdminLoading label="Loading payments and revenue…" />;

  if (!data) {
    return (
      <>
        <AdminPageHeader eyebrow="Operations" title="Payments" description="Track orders, revenue and Premium upgrades across StoryBook." />
        <div className="adm-panel">
          <AdminEmpty
            icon={<CreditCardIcon size={22} />}
            title="Could not open payments"
            description={error || 'Please try again in a moment.'}
            action={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Try again</button>}
          />
        </div>
      </>
    );
  }

  const { summary } = data;
  const currency = summary.currency || 'INR';

  return (
    <>
      <AdminPageHeader
        eyebrow="Operations"
        title="Payments & revenue"
        description="Every Razorpay order, signup and Premium upgrade across the platform."
        actions={
          <button type="button" className="adm-button adm-button-primary" onClick={() => void load(true)} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : 'Refresh data'}
          </button>
        }
      />

      <section className="adm-stats-grid" aria-label="Revenue totals">
        <AdminStatCard
          label="Total revenue"
          value={formatMoney(summary.totalRevenue, currency)}
          hint={`${summary.paidCount} paid order${summary.paidCount === 1 ? '' : 's'}`}
          icon={<CreditCardIcon size={19} />}
          accent
        />
        <AdminStatCard
          label="This month"
          value={formatMoney(summary.thisMonthRevenue, currency)}
          hint="Paid orders this calendar month"
          icon={<CreditCardIcon size={19} />}
        />
        <AdminStatCard
          label="Pending orders"
          value={summary.pendingCount}
          hint={`${summary.paidCount} paid · ${summary.pendingCount} waiting`}
          icon={<CreditCardIcon size={19} />}
        />
        <AdminStatCard
          label="Order mix"
          value={summary.signupCount + summary.upgradeCount}
          hint={`${summary.signupCount} signup · ${summary.upgradeCount} upgrade`}
          icon={<CreditCardIcon size={19} />}
        />
      </section>

      <section className="adm-panel adm-payments-chart-panel">
        <div className="adm-panel-head">
          <div>
            <h2 className="adm-panel-title">Monthly revenue</h2>
            <p className="adm-panel-sub">Paid order value over the last six months.</p>
          </div>
        </div>
        <div className="adm-chart">
          {data.monthly.map((month) => (
            <div className="adm-chart-col" key={month.label}>
              <div className="adm-chart-bars">
                <span
                  className="adm-chart-bar is-revenue"
                  style={{ height: `${Math.max(4, (month.revenue / maxRevenue) * 170)}px` }}
                  title={`${formatMoney(month.revenue, currency)} from ${month.count} order${month.count === 1 ? '' : 's'}`}
                />
              </div>
              <span className="adm-chart-label">{month.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="adm-table-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <span className="adm-search-wrap">
              <SearchIcon size={17} className="adm-search-icon" />
              <input
                className="adm-search"
                placeholder="Search orders, customers, families…"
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
                <option value="paid">Paid</option>
                <option value="created">Pending</option>
              </select>
              <ChevronDownIcon size={15} className="adm-select-chevron" />
            </span>
            <span className="adm-select-wrap">
              <select
                className="adm-select"
                value={kindFilter}
                onChange={(event) => {
                  setKindFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All order types</option>
                <option value="signup">Signup</option>
                <option value="upgrade">Upgrade</option>
              </select>
              <ChevronDownIcon size={15} className="adm-select-chevron" />
            </span>
          </div>
          <span className="adm-toolbar-note">
            {filtered.length !== data.items.length ? `${filtered.length} matching orders` : 'All orders'}
          </span>
        </div>

        {visible.length === 0 ? (
          <AdminEmpty
            icon={<CreditCardIcon size={22} />}
            title={data.items.length ? 'No matching orders' : 'No payments yet'}
            description={
              data.items.length
                ? 'Try a different search or filter.'
                : 'Orders will appear here as families sign up for Premium.'
            }
          />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Family</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Paid</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="adm-stack">
                        <strong className="adm-primary-text adm-mono">{item.orderId}</strong>
                        <span className="adm-secondary-text">{item.paymentId || 'No payment id yet'}</span>
                      </span>
                    </td>
                    <td>
                      <span className="adm-stack">
                        <strong className="adm-primary-text">{item.userName || '—'}</strong>
                        <span className="adm-secondary-text">{item.userEmail || '—'}</span>
                      </span>
                    </td>
                    <td>{item.familyName || <span className="adm-muted">—</span>}</td>
                    <td>
                      <AdminBadge tone={item.kind === 'upgrade' ? 'accent' : 'neutral'}>
                        {item.kind === 'upgrade' ? 'Upgrade' : 'Signup'}
                      </AdminBadge>
                    </td>
                    <td>
                      <strong className="adm-primary-text">{formatMoney(item.amount, item.currency || currency)}</strong>
                    </td>
                    <td>
                      <AdminBadge tone={item.status === 'paid' ? 'success' : 'warning'}>
                        {item.status === 'paid' ? 'Paid' : 'Pending'}
                      </AdminBadge>
                    </td>
                    <td>{formatDate(item.createdAt)}</td>
                    <td>{item.paidAt ? formatDateTime(item.paidAt) : <span className="adm-muted">—</span>}</td>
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
    </>
  );
}
