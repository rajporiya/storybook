import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  ArrowRightIcon,
  CalendarIcon,
  CapsuleIcon,
  FamilyIcon,
  HeartIcon,
  HomeIcon,
  PhotosIcon,
  PlusIcon,
  QuestionIcon,
  StoriesIcon,
  TimelineIcon,
  UsersIcon,
} from '../dashboard/icons';
import { AdminApiError, adminApi, clearAdminToken, formatBytes, formatDate, timeAgo, type AdminOverview } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader, AdminStatCard } from './components';
import { useAdmin } from './context';
import { resourceOrder, resourceConfigs } from './resources';

const countFor: Record<string, (overview: AdminOverview) => number> = {
  families: (overview) => overview.counts.families,
  users: (overview) => overview.counts.users,
  memories: (overview) => overview.counts.memories,
  'loved-ones': (overview) => overview.counts.lovedOnes,
  albums: (overview) => overview.counts.albums,
  timelines: (overview) => overview.counts.timelines,
  capsules: (overview) => overview.counts.capsules,
  library: (overview) => overview.counts.libraryPhotos,
  questions: (overview) => overview.counts.questions,
};

const shortDescriptions: Record<string, string> = {
  families: 'Plans, invite codes and family records',
  users: 'Accounts, access and family membership',
  memories: 'Every story and question answer',
  'loved-ones': 'The people pages families build',
  albums: 'Covers, captions and photo sets',
  timelines: 'Life events in their own order',
  capsules: 'Letters and media sealed for later',
  library: 'The shared photo shelf',
  questions: 'Custom prompts and answers',
};

export function AdminOverviewPage() {
  const navigate = useNavigate();
  const { toast } = useAdmin();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const payload = await adminApi<AdminOverview>('/overview');
      setOverview(payload);
    } catch (err: any) {
      if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
        clearAdminToken();
        void navigate({ to: '/admin/login', replace: true });
        return;
      }
      setError(err?.message ?? 'Could not load the admin overview.');
      if (quiet) toast(err?.message ?? 'Could not refresh the overview.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const maxGrowth = useMemo(() => {
    if (!overview) return 1;
    return Math.max(1, ...overview.growth.flatMap((month) => [month.users, month.families, month.memories]));
  }, [overview]);

  const planTotal = overview ? overview.plans.free + overview.plans.premium : 0;
  const freePercent = planTotal ? Math.round((overview!.plans.free / planTotal) * 100) : 0;
  const premiumPercent = planTotal ? 100 - freePercent : 0;

  if (loading) return <AdminLoading label="Loading platform overview…" />;

  if (!overview) {
    return (
      <>
        <AdminPageHeader eyebrow="Admin" title="Platform overview" description="A live view of everything happening across StoryBook." />
        <div className="adm-panel">
          <AdminEmpty
            icon={<HomeIcon size={22} />}
            title="Could not open the overview"
            description={error || 'Please try again in a moment.'}
            action={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Try again</button>}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        eyebrow="Admin"
        title="Platform overview"
        description="Everything you manage lives here. Keep families, accounts and content healthy from one clean control room."
        actions={
          <>
            <a className="adm-button adm-button-ghost" href="/" target="_blank" rel="noreferrer">
              View public site
            </a>
            <button type="button" className="adm-button adm-button-primary" onClick={() => void load(true)} disabled={refreshing}>
              {refreshing ? 'Refreshing…' : 'Refresh data'}
            </button>
          </>
        }
      />

      <section className="adm-stats-grid" aria-label="Platform totals">
        <AdminStatCard label="Families" value={overview.counts.families} hint={`${overview.plans.premium} on Premium · ${overview.plans.free} on Free`} icon={<FamilyIcon size={19} />} accent />
        <AdminStatCard label="People" value={overview.counts.users} hint="Registered family members" icon={<UsersIcon size={19} />} />
        <AdminStatCard label="Memories" value={overview.counts.memories} hint={`${overview.counts.lovedOnes} loved ones remembered`} icon={<StoriesIcon size={19} />} />
        <AdminStatCard label="Library photos" value={overview.counts.libraryPhotos} hint={`${overview.counts.albums} albums · ${formatBytes(overview.storage?.usedBytes ?? 0)} stored`} icon={<PhotosIcon size={19} />} />
      </section>

      <section className="adm-dashboard-grid">
        <article className="adm-panel adm-chart-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Platform growth</h2>
              <p className="adm-panel-sub">New accounts, families and memories over the last six months.</p>
            </div>
            <div className="adm-chart-legend">
              <span><i className="is-users" /> People</span>
              <span><i className="is-families" /> Families</span>
              <span><i className="is-memories" /> Memories</span>
            </div>
          </div>
          <div className="adm-chart">
            {overview.growth.map((month) => (
              <div className="adm-chart-col" key={month.label}>
                <div className="adm-chart-bars">
                  <span className="adm-chart-bar is-users" style={{ height: `${Math.max(4, (month.users / maxGrowth) * 170)}px` }} title={`${month.users} new people`} />
                  <span className="adm-chart-bar is-families" style={{ height: `${Math.max(4, (month.families / maxGrowth) * 170)}px` }} title={`${month.families} new families`} />
                  <span className="adm-chart-bar is-memories" style={{ height: `${Math.max(4, (month.memories / maxGrowth) * 170)}px` }} title={`${month.memories} new memories`} />
                </div>
                <span className="adm-chart-label">{month.label}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Plan mix</h2>
              <p className="adm-panel-sub">Families by subscription.</p>
            </div>
            <AdminBadge tone="accent">{planTotal} total</AdminBadge>
          </div>
          <div className="adm-plan-value-row">
            <span>
              <strong>{overview.plans.premium}</strong>
              <small>Premium families</small>
            </span>
            <span>
              <strong>{overview.plans.free}</strong>
              <small>Free families</small>
            </span>
          </div>
          <div className="adm-plan-meter" aria-label={`${premiumPercent}% premium, ${freePercent}% free`}>
            <span className="is-premium" style={{ width: `${premiumPercent}%` }} />
            <span className="is-free" style={{ width: `${freePercent}%` }} />
          </div>
          <div className="adm-plan-labels">
            <span>{premiumPercent}% premium</span>
            <span>{freePercent}% free</span>
          </div>
          <div className="adm-mini-stat-list">
            <div>
              <span><QuestionIcon size={15} /> Questions answered</span>
              <strong>{overview.counts.answeredQuestions}</strong>
            </div>
            <div>
              <span><CapsuleIcon size={15} /> Total capsules</span>
              <strong>{overview.counts.capsules}</strong>
            </div>
            <div>
              <span><TimelineIcon size={15} /> Total timelines</span>
              <strong>{overview.counts.timelines}</strong>
            </div>
          </div>
        </article>
      </section>

      <section className="adm-section">
        <div className="adm-section-head">
          <div>
            <h2 className="adm-section-title">Manage the platform</h2>
            <p className="adm-section-sub">Every record type has full create, edit and delete controls.</p>
          </div>
        </div>
        <div className="adm-manage-grid">
          {resourceOrder.map((key) => {
            const config = resourceConfigs[key];
            const count = countFor[key](overview);
            return (
              <article className="adm-manage-card" key={key}>
                <div className="adm-manage-top">
                  <span className="adm-manage-icon"><config.icon size={18} /></span>
                  <AdminBadge tone={key === 'questions' ? 'accent' : 'neutral'}>{count}</AdminBadge>
                </div>
                <div>
                  <h3 className="adm-manage-title">{config.label}</h3>
                  <p className="adm-manage-text">{shortDescriptions[key]}</p>
                </div>
                <div className="adm-manage-actions">
                  <a href={`/admin/${key}`}>Manage <ArrowRightIcon size={13} /></a>
                  <a href={`/admin/${key}?new=1`} className="adm-manage-add"><PlusIcon size={13} /> Add</a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="adm-bottom-grid">
        <article className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Newest families</h2>
              <p className="adm-panel-sub">The latest spaces created on the platform.</p>
            </div>
            <a className="adm-panel-link" href="/admin/families">View all</a>
          </div>
          {overview.recentFamilies.length ? (
            <div className="adm-compact-list">
              {overview.recentFamilies.map((family) => (
                <div className="adm-compact-row" key={family.id}>
                  <span className="adm-compact-icon"><FamilyIcon size={16} /></span>
                  <span className="adm-compact-copy">
                    <strong>{family.name}</strong>
                    <small>{family.ownerName} · {family.memberCount} member{family.memberCount === 1 ? '' : 's'}</small>
                  </span>
                  <AdminBadge tone={family.plan === 'premium' ? 'accent' : 'neutral'}>
                    {family.plan === 'premium' ? 'Premium' : 'Free'}
                  </AdminBadge>
                </div>
              ))}
            </div>
          ) : (
            <AdminEmpty title="No families yet" description="Create the first family from the Families section." />
          )}
        </article>

        <article className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Recent activity</h2>
              <p className="adm-panel-sub">Fresh memories and new accounts.</p>
            </div>
            <CalendarIcon size={18} className="adm-panel-icon" />
          </div>
          <div className="adm-activity-list">
            {overview.recentMemories.map((memory) => (
              <div className="adm-activity-row" key={memory.id}>
                <span className="adm-activity-dot" />
                <span className="adm-activity-copy">
                  <strong>{memory.title}</strong>
                  <small>{memory.authorName} · {memory.familyName} · {timeAgo(memory.createdAt)}</small>
                </span>
                <a href="/admin/memories" aria-label="Manage memories"><ArrowRightIcon size={14} /></a>
              </div>
            ))}
            {overview.recentUsers.slice(0, 3).map((user) => (
              <div className="adm-activity-row" key={user.id}>
                <span className="adm-activity-dot is-user" />
                <span className="adm-activity-copy">
                  <strong>{user.name} joined</strong>
                  <small>{user.email} · {formatDate(user.createdAt)}</small>
                </span>
                <a href="/admin/users" aria-label="Manage users"><ArrowRightIcon size={14} /></a>
              </div>
            ))}
            {!overview.recentMemories.length && !overview.recentUsers.length ? (
              <AdminEmpty title="No activity yet" description="New accounts and memories will appear here." />
            ) : null}
          </div>
        </article>
      </section>

      <div className="adm-quickstrip">
        <span className="adm-quickstrip-icon"><HeartIcon size={17} /></span>
        <div>
          <strong>Admin tip</strong>
          <p>Use the storage button on any user in Users to raise their family’s shared storage limit. Deleting a family also deletes all of its content.</p>
        </div>
        <a href="/admin/families">Review families <ArrowRightIcon size={14} /></a>
      </div>
    </>
  );
}
