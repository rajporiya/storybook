import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { FamilyIcon, LibraryIcon, SearchIcon } from '../dashboard/icons';
import {
  AdminApiError,
  adminApi,
  clearAdminToken,
  formatBytes,
  formatDate,
  formatLimitMb,
  type AdminRecord,
} from './adminApi';
import {
  AdminBadge,
  AdminEmpty,
  AdminErrorBanner,
  AdminLoading,
  AdminModal,
  AdminPageHeader,
  AdminPerson,
  AdminStatCard,
} from './components';
import { useAdmin } from './context';

type StorageSummary = {
  totalUsedBytes: number;
  totalLimitBytes: number;
  familyCount: number;
  userCount: number;
  raisedFamilies: number;
  nearLimitFamilies: number;
  customLimitUsers: number;
};

type FamilyStorageRow = AdminRecord & {
  id: string;
  name: string;
  plan: 'free' | 'premium';
  memberCount: number;
  usedBytes: number;
  limitMb: number;
  limitBytes: number;
  planLimitMb: number;
  planLimitBytes: number;
  customLimit: boolean;
  percent: number;
};

type StorageUserRow = {
  id: string;
  name: string;
  email: string;
  familyId: string;
  familyName: string;
  usedBytes: number;
  storageLimitMb: number | null;
};

type LargestFileRow = {
  id: string;
  type: string;
  title: string;
  familyId: string;
  familyName: string;
  userId: string;
  userName: string;
  sizeBytes: number;
  createdAt: string | null;
};

type StoragePayload = {
  summary: StorageSummary;
  families: FamilyStorageRow[];
  topUsers: StorageUserRow[];
  largestFiles: LargestFileRow[];
};

const FILE_TYPE_LABELS: Record<string, string> = {
  memory: 'Memory',
  library: 'Library',
  album: 'Album',
  'loved-one': 'Loved one',
  timeline: 'Timeline',
  capsule: 'Capsule',
  chat: 'Chat',
};

export function AdminStoragePage() {
  const navigate = useNavigate();
  const { toast } = useAdmin();
  const [data, setData] = useState<StoragePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [limitTarget, setLimitTarget] = useState<FamilyStorageRow | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [limitError, setLimitError] = useState('');
  const [limitSaving, setLimitSaving] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const payload = await adminApi<StoragePayload>('/storage');
        setData(payload);
      } catch (err: any) {
        if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
          clearAdminToken();
          void navigate({ to: '/admin/login', replace: true });
          return;
        }
        setError(err?.message ?? 'Could not load storage analytics.');
        if (quiet) toast(err?.message ?? 'Could not refresh storage analytics.', 'error');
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

  const families = useMemo(() => {
    if (!data) return [];
    const query = search.trim().toLowerCase();
    if (!query) return data.families;
    return data.families.filter((family) => family.name.toLowerCase().includes(query));
  }, [data, search]);

  const openLimit = (family: FamilyStorageRow) => {
    setLimitTarget(family);
    setLimitInput(family.customLimit ? String(family.limitMb) : '');
    setLimitError('');
  };

  const bumpLimit = (deltaMb: number) => {
    if (!limitTarget) return;
    const typed = Number(limitInput);
    const base =
      limitInput.trim() !== '' && Number.isFinite(typed) && typed > 0 ? typed : Number(limitTarget.limitMb || 0);
    setLimitInput(String(Math.max(1, Math.round(base + deltaMb))));
    setLimitError('');
  };

  const saveLimit = async () => {
    if (!limitTarget) return;
    setLimitError('');
    const raw = limitInput.trim();
    let storageLimitMb: number | null = null;
    if (raw !== '') {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < limitTarget.planLimitMb) {
        setLimitError(
          `Enter at least ${formatLimitMb(limitTarget.planLimitMb)}, or leave empty to use the plan default.`,
        );
        return;
      }
      storageLimitMb = Math.round(parsed);
    }
    setLimitSaving(true);
    try {
      await adminApi(`/families/${limitTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ storageLimitMb }),
      });
      setLimitTarget(null);
      toast(
        storageLimitMb
          ? `Family storage limit set to ${formatLimitMb(storageLimitMb)}`
          : 'Family storage limit reset to the plan default',
      );
      await load(true);
    } catch (err: any) {
      if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
        clearAdminToken();
        void navigate({ to: '/admin/login', replace: true });
        return;
      }
      setLimitError(err?.message ?? 'Could not update the family storage limit.');
    } finally {
      setLimitSaving(false);
    }
  };

  if (loading) return <AdminLoading label="Loading storage analytics…" />;

  if (!data) {
    return (
      <>
        <AdminPageHeader
          eyebrow="Operations"
          title="Storage"
          description="See how families use shared storage and raise limits where needed."
        />
        <div className="adm-panel">
          <AdminEmpty
            icon={<LibraryIcon size={22} />}
            title="Could not load storage analytics"
            description={error || 'Please try again in a moment.'}
            action={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Try again</button>}
          />
        </div>
      </>
    );
  }

  const { summary } = data;
  const capacityPercent =
    summary.totalLimitBytes > 0 ? Math.min(100, (summary.totalUsedBytes / summary.totalLimitBytes) * 100) : 0;

  return (
    <>
      <AdminPageHeader
        eyebrow="Operations"
        title="Storage management"
        description="Monitor shared family storage, spot heavy users and raise limits per family."
        actions={
          <button type="button" className="adm-button adm-button-primary" onClick={() => void load(true)} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : 'Refresh data'}
          </button>
        }
      />

      <section className="adm-stats-grid" aria-label="Storage totals">
        <AdminStatCard
          label="Total stored"
          value={formatBytes(summary.totalUsedBytes)}
          hint={`${capacityPercent.toFixed(capacityPercent >= 10 ? 0 : 1)}% of ${formatBytes(summary.totalLimitBytes)} provisioned`}
          icon={<LibraryIcon size={19} />}
          accent
        />
        <AdminStatCard
          label="Families"
          value={summary.familyCount}
          hint={`${summary.userCount} users · ${summary.raisedFamilies} with raised limits`}
          icon={<FamilyIcon size={19} />}
        />
        <AdminStatCard
          label="Near limit"
          value={summary.nearLimitFamilies}
          hint="Families at 80% of their storage cap"
          icon={<LibraryIcon size={19} />}
        />
        <AdminStatCard
          label="Custom limits"
          value={summary.customLimitUsers}
          hint="Users with an admin-set storage limit"
          icon={<LibraryIcon size={19} />}
        />
      </section>

      <section className="adm-table-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <span className="adm-search-wrap">
              <SearchIcon size={17} className="adm-search-icon" />
              <input
                className="adm-search"
                placeholder="Search families…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </span>
          </div>
          <span className="adm-toolbar-note">
            {families.length !== data.families.length ? `${families.length} matching families` : 'All families'}
          </span>
        </div>

        {families.length === 0 ? (
          <AdminEmpty
            icon={<LibraryIcon size={22} />}
            title={data.families.length ? 'No matching families' : 'No families yet'}
            description={data.families.length ? 'Try a different family name.' : 'Families will appear here as accounts are created.'}
          />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Family</th>
                  <th>Plan</th>
                  <th>Members</th>
                  <th>Storage used</th>
                  <th>Usage</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {families.map((family) => (
                  <tr key={family.id}>
                    <td>
                      <AdminPerson name={family.name} meta={`Created ${formatDate(family.createdAt)}`} />
                    </td>
                    <td>
                      <AdminBadge tone={family.plan === 'premium' ? 'accent' : 'neutral'}>
                        {family.plan === 'premium' ? 'Premium' : 'Free'}
                      </AdminBadge>
                    </td>
                    <td>{family.memberCount}</td>
                    <td>
                      <span className="adm-stack">
                        <strong className="adm-primary-text">
                          {formatBytes(family.usedBytes)} <span className="adm-muted">of {formatLimitMb(family.limitMb)}</span>
                        </strong>
                        <span className="adm-secondary-text">
                          Plan default {formatLimitMb(family.planLimitMb)}
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className="adm-storage adm-storage-wide">
                        <span className="adm-storage-top">
                          <strong>{family.percent}%</strong>
                          {family.customLimit ? <AdminBadge tone="accent">Raised</AdminBadge> : null}
                          {family.percent >= 80 ? <AdminBadge tone="warning">Near limit</AdminBadge> : null}
                        </span>
                        <span className="adm-storage-track" aria-hidden="true">
                          <span style={{ width: `${family.percent > 0 ? Math.max(3, family.percent) : 0}%` }} />
                        </span>
                      </span>
                    </td>
                    <td className="is-right">
                      <button
                        type="button"
                        className="adm-button adm-button-ghost adm-compact-button"
                        onClick={() => openLimit(family)}
                      >
                        Set limit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="adm-bottom-grid">
        <article className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Top contributors</h2>
              <p className="adm-panel-sub">Users storing the most media across their families.</p>
            </div>
          </div>
          {data.topUsers.length ? (
            <div className="adm-compact-list">
              {data.topUsers.map((user) => (
                <div className="adm-compact-row" key={user.id}>
                  <span className="adm-compact-icon"><LibraryIcon size={16} /></span>
                  <span className="adm-compact-copy">
                    <strong>{user.name}</strong>
                    <small>{user.email} · {user.familyName}</small>
                  </span>
                  <AdminBadge tone="neutral">{formatBytes(user.usedBytes)}</AdminBadge>
                </div>
              ))}
            </div>
          ) : (
            <AdminEmpty title="No uploads yet" description="Users who upload photos will appear here." />
          )}
        </article>

        <article className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Largest media</h2>
              <p className="adm-panel-sub">The heaviest stored memories, photos and chat images.</p>
            </div>
          </div>
          {data.largestFiles.length ? (
            <div className="adm-compact-list">
              {data.largestFiles.map((file, index) => (
                <div className="adm-compact-row" key={`${file.type}-${file.id}-${index}`}>
                  <span className="adm-compact-icon"><LibraryIcon size={16} /></span>
                  <span className="adm-compact-copy">
                    <strong>{file.title || FILE_TYPE_LABELS[file.type] || 'Media'}</strong>
                    <small>
                      {FILE_TYPE_LABELS[file.type] ?? file.type} · {file.familyName} · {file.userName}
                    </small>
                  </span>
                  <AdminBadge tone="accent">{formatBytes(file.sizeBytes)}</AdminBadge>
                </div>
              ))}
            </div>
          ) : (
            <AdminEmpty title="No media stored yet" description="Stored photos and images will be ranked here by size." />
          )}
        </article>
      </section>

      <AdminModal
        open={Boolean(limitTarget)}
        title="Set family storage limit"
        subtitle={limitTarget ? `Adjust shared storage for ${limitTarget.name}.` : undefined}
        onClose={() => {
          if (!limitSaving) setLimitTarget(null);
        }}
        busy={limitSaving}
        footer={
          <>
            <button
              type="button"
              className="adm-button adm-button-ghost"
              onClick={() => setLimitTarget(null)}
              disabled={limitSaving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="adm-button adm-button-primary"
              onClick={() => void saveLimit()}
              disabled={limitSaving}
            >
              {limitSaving ? 'Saving…' : 'Save family limit'}
            </button>
          </>
        }
      >
        {limitTarget ? (
          <div className="adm-storage-modal">
            {limitError ? <AdminErrorBanner message={limitError} /> : null}
            <div className="adm-storage-summary">
              <div>
                <span>Plan default</span>
                <strong>{formatLimitMb(limitTarget.planLimitMb)}</strong>
              </div>
              <div>
                <span>Current limit</span>
                <strong>{formatLimitMb(limitTarget.limitMb)}</strong>
              </div>
              <div>
                <span>Used</span>
                <strong>{formatBytes(limitTarget.usedBytes)}</strong>
              </div>
              <div>
                <span>Members</span>
                <strong>{limitTarget.memberCount}</strong>
              </div>
            </div>
            <div className="adm-storage-quick">
              <button type="button" className="adm-button adm-button-ghost" onClick={() => bumpLimit(1024)}>+1 GB</button>
              <button type="button" className="adm-button adm-button-ghost" onClick={() => bumpLimit(5120)}>+5 GB</button>
              <button type="button" className="adm-button adm-button-ghost" onClick={() => bumpLimit(10240)}>+10 GB</button>
              <button
                type="button"
                className="adm-button adm-button-ghost"
                onClick={() => {
                  setLimitInput('');
                  setLimitError('');
                }}
              >
                Reset to plan default
              </button>
            </div>
            <label className="adm-field">
              <span className="adm-label">New family storage limit (MB)</span>
              <input
                className="adm-input"
                type="number"
                min={1}
                step={1}
                placeholder={`Plan default · ${formatLimitMb(limitTarget.planLimitMb)}`}
                value={limitInput}
                onChange={(event) => setLimitInput(event.target.value)}
              />
              <span className="adm-help">
                Leave empty to remove the family-level override. The effective shared cap is the highest of the plan
                default, this family limit and any member-level limits.
              </span>
            </label>
          </div>
        ) : null}
      </AdminModal>
    </>
  );
}
