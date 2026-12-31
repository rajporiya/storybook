import { useCallback, useEffect, useState } from 'react';
import { adminApi, formatDate, formatDateTime } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader, AdminStatCard } from './components';
import { useAdmin } from './context';
import { FamilyIcon, HeartIcon, StoriesIcon, UsersIcon } from '../dashboard/icons';

type Analytics = {
  active: { dau: number; wau: number; mau: number; totalUsers: number };
  funnel: { label: string; value: number }[];
  cohorts: { label: string; size: number; retained: number; rate: number }[];
  features: Record<string, number>;
  trialsExpiring: { id: string; name: string; email: string; trialEndsAt: string; familyName: string }[];
  inactiveUsers: { id: string; name: string; email: string; lastActiveAt: string | null; createdAt: string; familyName: string }[];
  generatedAt: string;
};

const FEATURE_LABELS: Record<string, string> = {
  voiceNotes: 'Voice notes recorded',
  guestInvites: 'Guest links created',
  guestContributions: 'Guest contributions received',
  walls: 'Event walls created',
  publishedStories: 'Public stories published',
  pendingStories: 'Stories awaiting moderation',
  readyBooks: 'Memory books generated',
  mediaFiles: 'Media files stored',
  archiveChunks: 'Archive entries indexed',
  capsules: 'Time capsules sealed',
  answeredQuestions: 'Questions answered',
  familiesWithInvites: 'Families with 2+ members',
  paidOrders: 'Paid orders',
  premiumUpgrades: 'Premium upgrades',
};

export function AdminAnalyticsPage() {
  const { toast } = useAdmin();
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminApi<Analytics>('/analytics'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load analytics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <AdminLoading label="Crunching platform analytics…" />;

  if (!data) {
    return (
      <>
        <AdminPageHeader eyebrow="Admin" title="Growth & retention" description="Product analytics across signups, activation and engagement." />
        <div className="adm-panel">
          <AdminEmpty title="Analytics unavailable" description={error || 'Try again in a moment.'} action={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Try again</button>} />
        </div>
      </>
    );
  }

  const topFunnel = Math.max(1, data.funnel[0]?.value ?? 1);
  const featureRows = Object.entries(data.features);

  return (
    <>
      <AdminPageHeader
        eyebrow="Admin"
        title="Growth & retention"
        description="Who is active, where families drop off between signup and Premium, which features are being adopted, and who needs a nudge."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => { void load(); toast('Analytics refreshed'); }}>Refresh</button>}
      />

      <section className="adm-stats-grid">
        <AdminStatCard label="Daily active" value={data.active.dau} hint="Signed-in activity in the last 24 hours" icon={<UsersIcon size={18} />} accent />
        <AdminStatCard label="Weekly active" value={data.active.wau} hint="Last 7 days" icon={<StoriesIcon size={18} />} />
        <AdminStatCard label="Monthly active" value={data.active.mau} hint="Last 30 days" icon={<HeartIcon size={18} />} />
        <AdminStatCard label="Total accounts" value={data.active.totalUsers} hint={data.active.totalUsers ? `${Math.round((data.active.mau / data.active.totalUsers) * 100)}% monthly stickiness` : ''} icon={<FamilyIcon size={18} />} />
      </section>

      <section className="adm-dashboard-grid" style={{ marginTop: 20 }}>
        <article className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Activation funnel</h2>
              <p className="adm-panel-sub">How families move from creating an account to paying for Premium.</p>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 16 }}>
            {data.funnel.map((step, index) => {
              const width = Math.max(2, Math.round((step.value / topFunnel) * 100));
              const previous = index > 0 ? data.funnel[index - 1].value : null;
              const conversion = previous ? Math.round((step.value / Math.max(1, previous)) * 100) : 100;
              return (
                <div key={step.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6, color: '#334155' }}>
                    <strong>{step.label}</strong>
                    <span>
                      {step.value.toLocaleString()} {index > 0 ? <span style={{ color: '#94a3b8' }}>· {conversion}% of previous</span> : null}
                    </span>
                  </div>
                  <div className="feat-progress" style={{ height: 12 }}>
                    <span style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Weekly signup cohorts</h2>
              <p className="adm-panel-sub">Of the people who joined that week, how many were active in the last 7 days.</p>
            </div>
          </div>
          <table className="feat-table">
            <thead>
              <tr><th>Week starting</th><th>New accounts</th><th>Active recently</th><th>Rate</th></tr>
            </thead>
            <tbody>
              {data.cohorts.map((cohort) => (
                <tr key={cohort.label}>
                  <td>{cohort.label}</td>
                  <td>{cohort.size}</td>
                  <td>{cohort.retained}</td>
                  <td><strong>{cohort.rate}%</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="adm-panel-sub" style={{ marginTop: 10 }}>Retention is approximated from each account’s most recent activity.</p>
        </article>
      </section>

      <section className="adm-panel" style={{ marginTop: 20 }}>
        <div className="adm-panel-head">
          <div>
            <h2 className="adm-panel-title">Feature adoption</h2>
            <p className="adm-panel-sub">Proof points for the advanced feature set across the whole platform.</p>
          </div>
        </div>
        <div className="feat-grid">
          {featureRows.map(([key, value]) => (
            <div key={key} className="feat-version-box">
              <div className="feat-stat">
                <strong>{key === 'mediaBytes' ? `${(Number(value) / (1024 * 1024)).toFixed(1)} MB` : Number(value).toLocaleString()}</strong>
                <small>{FEATURE_LABELS[key] ?? key}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="adm-dashboard-grid" style={{ marginTop: 20 }}>
        <article className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Trials ending in 48 hours</h2>
              <p className="adm-panel-sub">Reach out or send a nudge before they lapse.</p>
            </div>
            <AdminBadge tone="warning">{data.trialsExpiring.length}</AdminBadge>
          </div>
          {data.trialsExpiring.length ? (
            <table className="feat-table">
              <thead><tr><th>Person</th><th>Family</th><th>Trial ends</th></tr></thead>
              <tbody>
                {data.trialsExpiring.map((user) => (
                  <tr key={user.id}>
                    <td><strong>{user.name}</strong><br /><small style={{ color: '#64748b' }}>{user.email}</small></td>
                    <td>{user.familyName || '—'}</td>
                    <td>{formatDateTime(user.trialEndsAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <AdminEmpty title="No trials ending soon" description="Nobody’s free trial ends in the next two days." />
          )}
        </article>

        <article className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Inactive for 30+ days</h2>
              <p className="adm-panel-sub">Families that may need a check-in.</p>
            </div>
            <AdminBadge tone="neutral">{data.inactiveUsers.length}</AdminBadge>
          </div>
          {data.inactiveUsers.length ? (
            <table className="feat-table">
              <thead><tr><th>Person</th><th>Family</th><th>Last active</th></tr></thead>
              <tbody>
                {data.inactiveUsers.map((user) => (
                  <tr key={user.id}>
                    <td><strong>{user.name}</strong><br /><small style={{ color: '#64748b' }}>{user.email}</small></td>
                    <td>{user.familyName || '—'}</td>
                    <td>{user.lastActiveAt ? formatDate(user.lastActiveAt) : `Joined ${formatDate(user.createdAt)}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <AdminEmpty title="Everyone has been active" description="No inactive accounts to follow up with." />
          )}
        </article>
      </section>
    </>
  );
}
