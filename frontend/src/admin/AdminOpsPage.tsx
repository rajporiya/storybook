import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminApi, formatDate, formatDateTime } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader, AdminStatCard } from './components';
import { useAdmin } from './context';

type Ops = {
  failedBooks: { id: string; title: string; error: string; updatedAt: string }[];
  compilingBooks: number;
  media: { kind: string; count: number; bytes: number }[];
  orphanMediaCount: number;
  pending: { guestContributions: number; wallPosts: number; openReports: number };
  archiveChunks: number;
  voiceNotes: number;
  couponCount: number;
  flagCount: number;
  activeAnnouncements: number;
  revenue: { total: number; count: number };
  integrations: { ai: boolean; email: boolean; payments: boolean; webhook: boolean; push: boolean; redis: string };
};

type Health = {
  time: string;
  uptimeSec: number;
  memoryMb: number;
  db: { ok: boolean; latencyMs: number };
  redis: { ok: boolean; latencyMs: number };
  jobs: Record<string, number>;
  jobTypes: string[];
  scheduler: { lastRunAt: string | null; lastRunSummary: Record<string, number | string> };
  maintenance: { enabled: boolean; message: string };
  backups: { filename: string; bytes: number; createdAt: string }[];
  node: string;
};

type Job = { id: string; type: string; status: string; label: string; attempts: number; maxAttempts: number; error: string; result: string; payloadPreview: string; runAt: string; startedAt: string | null; finishedAt: string | null; createdAt: string };
type Flag = { id: string; key: string; label: string; description: string; enabled: boolean; rolloutPercent: number; plans: string[]; familyIds: string[]; scheduledAt: string | null; history: { at: string; by: string; change: string }[] };
type Announcement = { id: string; title: string; body: string; tone: string; audience: string; active: boolean; emailedCount: number; createdAt: string };
type AdminAccount = { id: string; name: string; email: string; role: string; roleLabel: string; active: boolean; permissions?: Record<string, string>; twoFactorEnabled?: boolean; lastLoginAt?: string | null; createdAt?: string };
type AdminList = { items: AdminAccount[]; envAdmin: { email: string; name: string; role: string }; roles: Record<string, string> };

const INTEGRATION_LABELS: Record<string, string> = {
  ai: 'AI provider', email: 'Email (SMTP)', payments: 'Razorpay payments', webhook: 'Razorpay webhook', push: 'Web push (VAPID)', redis: 'Redis',
};

export function AdminOpsPage() {
  const { toast, admin } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [ops, setOps] = useState<Ops | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobStats, setJobStats] = useState<Record<string, number>>({});
  const [jobFilter, setJobFilter] = useState('');
  const [flags, setFlags] = useState<Flag[]>([]);
  const [flagDrafts, setFlagDrafts] = useState<Record<string, { rollout: string; plans: string; families: string; scheduledAt: string }>>({});
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [team, setTeam] = useState<AdminList | null>(null);
  const [modules, setModules] = useState<string[]>([]);
  const [permOpen, setPermOpen] = useState('');
  const [permDrafts, setPermDrafts] = useState<Record<string, Record<string, string>>>({});
  const [busy, setBusy] = useState('');

  const [flagKey, setFlagKey] = useState('');
  const [flagLabel, setFlagLabel] = useState('');
  const [flagDescription, setFlagDescription] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annTone, setAnnTone] = useState('info');
  const [annAudience, setAnnAudience] = useState('all');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminRole, setAdminRole] = useState('support');
  const [maintMessage, setMaintMessage] = useState('');
  const [twoFaSetup, setTwoFaSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [opsPayload, healthPayload, jobPayload, flagPayload, annPayload, teamPayload, metaPayload] = await Promise.all([
        adminApi<Ops>('/ops'),
        adminApi<Health>('/ops/health'),
        adminApi<{ stats: Record<string, number>; items: Job[] }>(`/jobs${jobFilter ? `?status=${jobFilter}` : ''}`),
        adminApi<{ items: Flag[] }>('/flags'),
        adminApi<{ items: Announcement[] }>('/announcements'),
        adminApi<AdminList>('/admins').catch(() => null),
        adminApi<{ modules: string[] }>('/team/meta').catch(() => ({ modules: [] })),
      ]);
      setOps(opsPayload);
      setHealth(healthPayload);
      setJobs(jobPayload.items);
      setJobStats(jobPayload.stats);
      setFlags(flagPayload.items);
      setAnnouncements(annPayload.items);
      setTeam(teamPayload);
      setModules(metaPayload.modules);
      setMaintMessage(healthPayload.maintenance.message ?? '');
      const drafts: Record<string, { rollout: string; plans: string; families: string; scheduledAt: string }> = {};
      for (const flag of flagPayload.items) {
        drafts[flag.key] = {
          rollout: String(flag.rolloutPercent ?? 0),
          plans: (flag.plans ?? []).join(', '),
          families: (flag.familyIds ?? []).join(', '),
          scheduledAt: flag.scheduledAt ? new Date(flag.scheduledAt).toISOString().slice(0, 16) : '',
        };
      }
      setFlagDrafts(drafts);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load operations data');
    } finally {
      setLoading(false);
    }
  }, [jobFilter, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (key: string, fn: () => Promise<string | void>) => {
    if (busy) return;
    setBusy(key);
    try {
      const message = await fn();
      if (message) toast(message);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That action failed');
    } finally {
      setBusy('');
    }
  };

  const saveFlag = (flag: Flag) => {
    const draft = flagDrafts[flag.key];
    void run(`flag-${flag.key}`, async () => {
      await adminApi('/flags', {
        method: 'POST',
        body: JSON.stringify({
          key: flag.key,
          label: flag.label,
          description: flag.description,
          enabled: flag.enabled,
          rolloutPercent: Math.max(0, Math.min(100, Number(draft?.rollout) || 0)),
          plans: (draft?.plans ?? '').split(',').map((item) => item.trim()).filter(Boolean),
          familyIds: (draft?.families ?? '').split(',').map((item) => item.trim()).filter(Boolean),
          scheduledAt: draft?.scheduledAt ? new Date(draft.scheduledAt).toISOString() : null,
        }),
      });
      return `${flag.label} saved`;
    });
  };

  const toggleFlag = (flag: Flag, killSwitch = false) =>
    run(`flag-${flag.key}`, async () => {
      await adminApi('/flags', { method: 'POST', body: JSON.stringify({ key: flag.key, label: flag.label, description: flag.description, ...(killSwitch ? { killSwitch: true } : { enabled: !flag.enabled }) }) });
      return killSwitch ? `${flag.label} killed` : `${flag.label} ${flag.enabled ? 'disabled' : 'enabled'}`;
    });

  const addFlag = (event: FormEvent) => {
    event.preventDefault();
    if (!flagKey.trim() || !flagLabel.trim()) return;
    void run('flag-add', async () => {
      await adminApi('/flags', { method: 'POST', body: JSON.stringify({ key: flagKey.trim(), label: flagLabel.trim(), description: flagDescription.trim(), enabled: false }) });
      setFlagKey('');
      setFlagLabel('');
      setFlagDescription('');
      return 'Feature flag saved';
    });
  };

  const createAnnouncement = (event: FormEvent) => {
    event.preventDefault();
    if (!annTitle.trim()) return;
    void run('ann-create', async () => {
      await adminApi('/announcements', { method: 'POST', body: JSON.stringify({ title: annTitle.trim(), body: annBody.trim(), tone: annTone, audience: annAudience }) });
      setAnnTitle('');
      setAnnBody('');
      return 'Announcement published as an in-app banner';
    });
  };

  const sendAnnouncement = (item: Announcement) =>
    run(`ann-send-${item.id}`, async () => {
      const payload = await adminApi<{ message: string }>(`/announcements/${item.id}/send`, { method: 'POST', body: JSON.stringify({ sendEmail: true }) });
      return payload.message;
    });

  const setAnnouncementActive = (item: Announcement, active: boolean) =>
    run(`ann-active-${item.id}`, async () => {
      await adminApi(`/announcements/${item.id}`, { method: 'PATCH', body: JSON.stringify({ active }) });
    });

  const deleteAnnouncement = (item: Announcement) =>
    run(`ann-del-${item.id}`, async () => {
      await adminApi(`/announcements/${item.id}`, { method: 'DELETE' });
      return 'Announcement deleted';
    });

  const createAdmin = (event: FormEvent) => {
    event.preventDefault();
    if (!adminName.trim() || !adminEmail.trim() || adminPassword.length < 8) return;
    void run('admin-create', async () => {
      await adminApi('/admins', { method: 'POST', body: JSON.stringify({ name: adminName.trim(), email: adminEmail.trim(), password: adminPassword, role: adminRole }) });
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      return 'Admin account created';
    });
  };

  const updateAdmin = (account: AdminAccount, changes: { role?: string; active?: boolean }) =>
    run(`admin-${account.id}`, async () => {
      await adminApi(`/admins/${account.id}`, { method: 'PATCH', body: JSON.stringify(changes) });
    });

  const deleteAdmin = (account: AdminAccount) => {
    if (!window.confirm(`Remove admin access for ${account.name}?`)) return;
    void run(`admin-del-${account.id}`, async () => {
      await adminApi(`/admins/${account.id}`, { method: 'DELETE' });
      return 'Admin account removed';
    });
  };

  const togglePermPanel = (account: AdminAccount) => {
    if (permOpen === account.id) {
      setPermOpen('');
      return;
    }
    setPermOpen(account.id);
    setPermDrafts((current) => ({ ...current, [account.id]: { ...(account.permissions ?? {}), ...(current[account.id] ?? {}) } }));
  };

  const savePermissions = (account: AdminAccount) =>
    run(`perm-${account.id}`, async () => {
      const draft = permDrafts[account.id] ?? {};
      const permissions: Record<string, string> = {};
      for (const [key, value] of Object.entries(draft)) if (value === 'view' || value === 'edit') permissions[key] = value;
      await adminApi(`/team/${account.id}/permissions`, { method: 'PATCH', body: JSON.stringify({ permissions }) });
      return 'Permissions updated';
    });

  const toggleMaintenance = () =>
    run('maintenance', async () => {
      const payload = await adminApi<{ message: string }>('/ops/maintenance', { method: 'PUT', body: JSON.stringify({ enabled: !health?.maintenance.enabled, message: maintMessage.trim() }) });
      return payload.message;
    });

  const createBackup = () =>
    run('backup', async () => {
      const payload = await adminApi<{ message: string }>('/ops/backups', { method: 'POST' });
      return payload.message;
    });

  const downloadBackup = async (filename: string) => {
    try {
      const token = window.localStorage.getItem('zippix.admin.token');
      const response = await fetch(`/api/admin/ops/backups/${encodeURIComponent(filename)}/download`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!response.ok) throw new Error('Could not download that backup');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not download that backup');
    }
  };

  const jobAction = (job: Job, action: 'retry' | 'cancel' | 'run') =>
    run(`job-${job.id}-${action}`, async () => {
      await adminApi(`/jobs/${job.id}/${action}`, { method: 'POST' });
      return `Job ${action === 'cancel' ? 'cancelled' : action === 'retry' ? 're-queued' : 'triggered'}`;
    });

  const startTwoFa = () =>
    run('2fa-setup', async () => {
      const payload = await adminApi<{ secret: string; qr: string }>('/me/2fa/setup', { method: 'POST' });
      setTwoFaSetup(payload);
      setRecoveryCodes([]);
    });

  const enableTwoFa = () =>
    run('2fa-enable', async () => {
      const payload = await adminApi<{ recoveryCodes: string[]; message: string }>('/me/2fa/enable', { method: 'POST', body: JSON.stringify({ code: twoFaCode.trim() }) });
      setRecoveryCodes(payload.recoveryCodes ?? []);
      setTwoFaSetup(null);
      setTwoFaCode('');
      return payload.message;
    });

  if (loading && !ops) return <AdminLoading label="Checking platform operations…" />;

  const isDbAdmin = Boolean(admin.id);
  const mediaTotals = (ops?.media ?? []).reduce((total, row) => ({ count: total.count + row.count, bytes: total.bytes + row.bytes }), { count: 0, bytes: 0 });

  return (
    <>
      <AdminPageHeader
        eyebrow="Platform operations"
        title="Health, jobs & team"
        description="Integration status, DB/Redis latency, background job queue, backups, maintenance mode, failed builds, media cleanup, archive reindex, feature flags with rollout targeting, announcements, RBAC permission grid and admin 2FA."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh health</button>}
      />

      <section className="adm-stats-grid">
        <AdminStatCard label="API dependencies" value={health ? `${health.db.ok ? 'DB ✓' : 'DB ✗'} · ${health.redis.ok ? 'Redis ✓' : 'Redis ✗'}` : '—'} hint={health ? `DB ${health.db.latencyMs}ms · Redis ${health.redis.latencyMs}ms · ${health.node}` : ''} icon={<span>🩺</span>} accent />
        <AdminStatCard label="Job queue" value={(jobStats.queued ?? 0) + (jobStats.running ?? 0)} hint={`${jobStats.queued ?? 0} queued · ${jobStats.running ?? 0} running · ${jobStats.failed ?? 0} failed · ${jobStats.done ?? 0} done`} icon={<span>⚙️</span>} />
        <AdminStatCard label="Media files" value={mediaTotals.count} hint={`${(mediaTotals.bytes / (1024 * 1024)).toFixed(1)} MB · ${ops?.orphanMediaCount ?? 0} missing · ${ops?.voiceNotes ?? 0} voice notes`} icon={<span>🖼</span>} />
        <AdminStatCard label="Revenue recorded" value={`₹${((ops?.revenue.total ?? 0) / 100).toLocaleString('en-IN')}`} hint={`${ops?.revenue.count ?? 0} paid invoices`} icon={<span>💳</span>} />
      </section>

      <div className="feat-grid" style={{ marginTop: 20, alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Integrations & scheduler</h2><p className="adm-panel-sub">Configured services degrade gracefully. Scheduler runs hourly + shortly after boot.</p></div></div>
          <div className="feat-row">
            {ops ? Object.entries(ops.integrations).map(([key, value]) => {
              const ok = key === 'redis' ? value === 'ready' : Boolean(value);
              return <span key={key} className={`feat-chip ${ok ? 'is-green' : 'is-amber'}`}>{ok ? '●' : '○'} {INTEGRATION_LABELS[key] ?? key}{key === 'redis' && !ok ? ` (${value})` : ''}</span>;
            }) : null}
          </div>
          <dl className="feat-kv" style={{ marginTop: 14 }}>
            <dt>Uptime</dt><dd>{health ? `${Math.floor(health.uptimeSec / 3600)}h ${Math.floor((health.uptimeSec % 3600) / 60)}m · ${health.memoryMb} MB RSS` : '—'}</dd>
            <dt>Last scheduler run</dt><dd>{health?.scheduler.lastRunAt ? formatDateTime(health.scheduler.lastRunAt) : 'Not yet (runs 15s after boot)'}</dd>
            <dt>Last sweep</dt><dd>{health?.scheduler.lastRunSummary ? JSON.stringify(health.scheduler.lastRunSummary) : '—'}</dd>
            <dt>Job types registered</dt><dd>{health?.jobTypes.join(', ') || '—'}</dd>
          </dl>
          <div className="feat-row" style={{ marginTop: 14 }}>
            <button type="button" className="adm-button adm-button-primary" onClick={() => void run('reindex', async () => { const payload = await adminApi<{ message: string }>('/ops/reindex', { method: 'POST', body: JSON.stringify({ limit: 100 }) }); return payload.message; })} disabled={busy === 'reindex'}>{busy === 'reindex' ? 'Reindexing…' : 'Reindex family archives'}</button>
            <button type="button" className="adm-button adm-button-ghost" onClick={() => void run('cleanup', async () => { const payload = await adminApi<{ removed: number }>('/ops/cleanup-media', { method: 'POST' }); return `Removed ${payload.removed} missing media records`; })} disabled={busy === 'cleanup'}>{busy === 'cleanup' ? 'Cleaning…' : 'Clean up missing media'}</button>
          </div>
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Maintenance mode & backups</h2><p className="adm-panel-sub">Maintenance blocks normal APIs (admins, auth and public pages stay reachable). Backups zip every collection as JSON with secrets redacted.</p></div></div>
          <div className="feat-stack">
            <div className="feat-version-box feat-stack">
              <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                <strong>Maintenance mode</strong>
                <AdminBadge tone={health?.maintenance.enabled ? 'danger' : 'success'}>{health?.maintenance.enabled ? 'ON' : 'Off'}</AdminBadge>
              </div>
              <input className="feat-input" value={maintMessage} onChange={(event) => setMaintMessage(event.target.value)} placeholder="Message shown to users during maintenance" maxLength={300} />
              <div className="feat-row"><button type="button" className={`adm-button ${health?.maintenance.enabled ? 'adm-button-ghost' : 'adm-button-danger-solid'}`} onClick={() => void toggleMaintenance()} disabled={busy === 'maintenance'}>{busy === 'maintenance' ? 'Saving…' : health?.maintenance.enabled ? 'Turn maintenance off' : 'Turn maintenance on'}</button></div>
            </div>
            <div className="feat-version-box feat-stack">
              <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                <strong>Backups</strong>
                <button type="button" className="adm-button adm-button-primary" onClick={() => void createBackup()} disabled={busy === 'backup'}>{busy === 'backup' ? 'Creating…' : 'Create backup now'}</button>
              </div>
              {health?.backups.length ? (
                <div className="feat-stack">
                  {health.backups.slice(0, 6).map((backup) => (
                    <div key={backup.filename} className="feat-row" style={{ justifyContent: 'space-between', fontSize: 12.5 }}>
                      <span><strong>{backup.filename}</strong> · {Math.round(backup.bytes / 1024)} KB · {formatDateTime(backup.createdAt)}</span>
                      <button type="button" className="adm-button adm-button-ghost" onClick={() => void downloadBackup(backup.filename)}>Download</button>
                    </div>
                  ))}
                </div>
              ) : <span className="feat-muted">No backups yet. They are saved under backend/storage/backups.</span>}
            </div>
          </div>
        </section>
      </div>

      <section className="adm-panel" style={{ marginTop: 20 }}>
        <div className="adm-panel-head">
          <div>
            <h2 className="adm-panel-title">Background job queue</h2>
            <p className="adm-panel-sub">Durable Mongo-backed queue polled every 4 seconds: memory-book builds, archive indexing, campaigns, reports and webhook replays. Failed jobs retry with backoff up to 3 attempts.</p>
          </div>
          <select className="feat-input" value={jobFilter} onChange={(event) => setJobFilter(event.target.value)} style={{ maxWidth: 150 }}>
            <option value="">All</option><option value="queued">Queued</option><option value="running">Running</option><option value="failed">Failed</option><option value="done">Done</option><option value="cancelled">Cancelled</option>
          </select>
        </div>
        {jobs.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="feat-table">
              <thead><tr><th>Job</th><th>Status</th><th>Attempts</th><th>Run at</th><th>Error / result</th><th /></tr></thead>
              <tbody>
                {jobs.slice(0, 40).map((job) => (
                  <tr key={job.id}>
                    <td><strong>{job.type}</strong><br /><small style={{ color: '#64748b' }}>{job.label || job.payloadPreview}</small></td>
                    <td><AdminBadge tone={job.status === 'done' ? 'success' : job.status === 'failed' ? 'danger' : job.status === 'running' ? 'accent' : job.status === 'cancelled' ? 'neutral' : 'warning'}>{job.status}</AdminBadge></td>
                    <td>{job.attempts}/{job.maxAttempts}</td>
                    <td>{formatDateTime(job.runAt)}</td>
                    <td style={{ maxWidth: 260 }}><small>{job.error || job.result || '—'}</small></td>
                    <td>
                      <div className="feat-row">
                        {['queued', 'failed', 'done', 'cancelled'].includes(job.status) ? <button type="button" className="adm-button adm-button-ghost" onClick={() => void jobAction(job, 'retry')} disabled={Boolean(busy)}>Retry</button> : null}
                        {['queued', 'failed'].includes(job.status) ? <button type="button" className="adm-button adm-button-ghost" onClick={() => void jobAction(job, 'run')} disabled={Boolean(busy)}>Run now</button> : null}
                        {['queued', 'running'].includes(job.status) ? <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void jobAction(job, 'cancel')} disabled={Boolean(busy)}>Cancel</button> : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <AdminEmpty title="No jobs yet" description="Book builds, indexing and campaigns will appear in this queue." />}
      </section>

      <section className="adm-panel" style={{ marginTop: 20 }}>
        <div className="adm-panel-head">
          <div>
            <h2 className="adm-panel-title">Failed builds & stuck jobs</h2>
            <p className="adm-panel-sub">{ops?.compilingBooks ?? 0} memory book(s) compiling · failed builds can be retried here.</p>
          </div>
          <AdminBadge tone={ops?.failedBooks.length ? 'danger' : 'success'}>{ops?.failedBooks.length ?? 0} failed</AdminBadge>
        </div>
        {ops?.failedBooks.length ? (
          <div className="feat-stack">
            {ops.failedBooks.map((book) => (
              <div key={book.id} className="feat-version-box">
                <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <strong>{book.title}</strong>
                    <p style={{ margin: '4px 0 0', color: '#be123c', fontSize: 12.5 }}>{book.error || 'Unknown error'}</p>
                    <small style={{ color: '#64748b' }}>Last attempt {formatDateTime(book.updatedAt)}</small>
                  </div>
                  <button type="button" className="adm-button adm-button-primary" onClick={() => void run(`book-${book.id}`, async () => { await adminApi(`/books/${book.id}/rebuild`, { method: 'POST' }); return 'Rebuild queued'; })} disabled={busy === `book-${book.id}`}>{busy === `book-${book.id}` ? 'Queueing…' : 'Retry build'}</button>
                </div>
              </div>
            ))}
          </div>
        ) : <AdminEmpty title="No failed builds" description="Every memory book rendered cleanly." />}
      </section>

      <div className="feat-grid" style={{ marginTop: 20, alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Feature flags 2.0</h2>
              <p className="adm-panel-sub">Global on/off, percentage rollout (deterministic per family), plan targeting, specific family IDs, scheduled enable, kill switch and change history. Per-family overrides are in each Family 360° workspace.</p>
            </div>
            <AdminBadge tone="neutral">{flags.length}</AdminBadge>
          </div>
          <form className="feat-inline-form" onSubmit={addFlag} style={{ marginBottom: 16 }}>
            <label className="feat-label">Key<input className="feat-input" value={flagKey} onChange={(event) => setFlagKey(event.target.value)} placeholder="voice_studio" /></label>
            <label className="feat-label">Label<input className="feat-input" value={flagLabel} onChange={(event) => setFlagLabel(event.target.value)} placeholder="Voice Studio beta" /></label>
            <label className="feat-label">Description<input className="feat-input" value={flagDescription} onChange={(event) => setFlagDescription(event.target.value)} placeholder="Optional" /></label>
            <button type="submit" className="adm-button adm-button-primary" disabled={busy === 'flag-add' || !flagKey.trim() || !flagLabel.trim()}>Save flag</button>
          </form>
          {flags.length ? (
            <div className="feat-stack">
              {flags.map((flag) => {
                const draft = flagDrafts[flag.key] ?? { rollout: '0', plans: '', families: '', scheduledAt: '' };
                const setDraft = (patch: Partial<typeof draft>) => setFlagDrafts((current) => ({ ...current, [flag.key]: { ...draft, ...patch } }));
                return (
                  <article key={flag.key} className="feat-version-box feat-stack">
                    <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                      <div><strong>{flag.label}</strong> <code style={{ fontSize: 11.5, color: '#64748b' }}>{flag.key}</code>{flag.description ? <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: 12.5 }}>{flag.description}</p> : null}</div>
                      <AdminBadge tone={flag.enabled ? 'success' : 'neutral'}>{flag.enabled ? 'Enabled' : 'Disabled'}</AdminBadge>
                    </div>
                    <div className="feat-inline-form">
                      <label className="feat-label">Rollout %<input className="feat-input" type="number" min={0} max={100} value={draft.rollout} onChange={(event) => setDraft({ rollout: event.target.value })} /></label>
                      <label className="feat-label">Plans (comma sep.)<input className="feat-input" value={draft.plans} onChange={(event) => setDraft({ plans: event.target.value })} placeholder="free, premium" /></label>
                      <label className="feat-label">Family IDs<input className="feat-input" value={draft.families} onChange={(event) => setDraft({ families: event.target.value })} placeholder="24-char IDs, comma separated" /></label>
                      <label className="feat-label">Enable at<input className="feat-input" type="datetime-local" value={draft.scheduledAt} onChange={(event) => setDraft({ scheduledAt: event.target.value })} /></label>
                    </div>
                    <div className="feat-row">
                      <button type="button" className="adm-button adm-button-primary" onClick={() => saveFlag(flag)} disabled={Boolean(busy)}>Save targeting</button>
                      <button type="button" className="adm-button adm-button-ghost" onClick={() => void toggleFlag(flag)} disabled={Boolean(busy)}>{flag.enabled ? 'Disable' : 'Enable'}</button>
                      <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void toggleFlag(flag, true)} disabled={Boolean(busy)}>Kill switch</button>
                    </div>
                    {flag.history.length ? (
                      <details>
                        <summary style={{ cursor: 'pointer', fontSize: 12.5, color: '#64748b' }}>Change history ({flag.history.length})</summary>
                        <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5, color: '#475569' }}>
                          {[...flag.history].reverse().slice(0, 6).map((entry, index) => (
                            <li key={index}>{formatDateTime(entry.at)} · {entry.by || 'system'} — {entry.change}</li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </article>
                );
              })}
            </div>
          ) : <AdminEmpty title="No feature flags" description="Add a flag above to gate a feature without redeploying." />}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Announcements & broadcasts</h2>
              <p className="adm-panel-sub">Banners appear on the dashboard; sending emails reaches the selected audience. For templates, scheduling and delivery logs use Campaigns.</p>
            </div>
            <AdminBadge tone="accent">{announcements.filter((item) => item.active).length} active</AdminBadge>
          </div>
          <form className="feat-stack" onSubmit={createAnnouncement} style={{ marginBottom: 16 }}>
            <div className="feat-inline-form">
              <label className="feat-label" style={{ flex: '1 1 240px' }}>Title<input className="feat-input" value={annTitle} onChange={(event) => setAnnTitle(event.target.value)} placeholder="New: Voice Story Studio is here" required /></label>
              <label className="feat-label">Tone
                <select className="feat-input" value={annTone} onChange={(event) => setAnnTone(event.target.value)}><option value="info">Info</option><option value="success">Success</option><option value="warning">Warning</option></select>
              </label>
              <label className="feat-label">Audience
                <select className="feat-input" value={annAudience} onChange={(event) => setAnnAudience(event.target.value)}><option value="all">Everyone</option><option value="free">Free families</option><option value="premium">Premium families</option><option value="trial_expiring">Trial ending soon</option></select>
              </label>
            </div>
            <label className="feat-label">Message<textarea className="feat-textarea" rows={2} value={annBody} onChange={(event) => setAnnBody(event.target.value)} placeholder="A short message shown in the banner and email." /></label>
            <div className="feat-row" style={{ justifyContent: 'flex-end' }}><button type="submit" className="adm-button adm-button-primary" disabled={busy === 'ann-create' || !annTitle.trim()}>Publish banner</button></div>
          </form>
          {announcements.length ? (
            <div className="feat-stack">
              {announcements.map((item) => (
                <div key={item.id} className="feat-version-box feat-stack">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <strong>{item.title}</strong>
                    <AdminBadge tone={item.active ? 'success' : 'neutral'}>{item.active ? 'Active' : 'Off'}</AdminBadge>
                  </div>
                  {item.body ? <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>{item.body}</p> : null}
                  <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>Audience: {item.audience} · {item.tone} · {item.emailedCount} emails sent · {formatDate(item.createdAt)}</p>
                  <div className="feat-row">
                    <button type="button" className="adm-button adm-button-primary" onClick={() => void sendAnnouncement(item)} disabled={busy === `ann-send-${item.id}`}>{busy === `ann-send-${item.id}` ? 'Sending…' : 'Email this audience'}</button>
                    <button type="button" className="adm-button adm-button-ghost" onClick={() => void setAnnouncementActive(item, !item.active)}>{item.active ? 'Deactivate' : 'Activate'}</button>
                    <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void deleteAnnouncement(item)}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          ) : <AdminEmpty title="No announcements yet" description="Publish a banner above." />}
        </section>
      </div>

      <section className="adm-panel" style={{ marginTop: 20 }}>
        <div className="adm-panel-head">
          <div>
            <h2 className="adm-panel-title">Admin team, roles & permissions</h2>
            <p className="adm-panel-sub">Super admins manage everything. Give Support / Moderator / Finance accounts either the role defaults or a custom per-module permissions grid (view / edit).</p>
          </div>
          <AdminBadge tone="accent">{team ? team.items.length : 0} accounts</AdminBadge>
        </div>

        <div className="feat-version-box feat-stack" style={{ marginBottom: 16 }}>
          <div className="feat-row" style={{ justifyContent: 'space-between' }}>
            <strong>Your admin account ({(admin.roleLabel ?? admin.role) || 'super'}) · {admin.email}</strong>
            <AdminBadge tone={admin.twoFactorEnabled ? 'success' : 'neutral'}>{admin.twoFactorEnabled ? '2FA on' : '2FA off'}</AdminBadge>
          </div>
          {isDbAdmin ? (
            <div className="feat-stack">
              {twoFaSetup ? (
                <div className="feat-row" style={{ alignItems: 'flex-start' }}>
                  <img className="feat-qr feat-qr-sm" src={twoFaSetup.qr} alt="Admin 2FA QR" />
                  <div className="feat-stack" style={{ flex: 1, minWidth: 220 }}>
                    <p className="feat-muted" style={{ margin: 0 }}>Scan with your authenticator app, then enter the 6-digit code. Setup key: <code>{twoFaSetup.secret}</code></p>
                    <div className="feat-row">
                      <input className="feat-input" style={{ maxWidth: 160 }} value={twoFaCode} onChange={(event) => setTwoFaCode(event.target.value)} placeholder="6-digit code" inputMode="numeric" maxLength={6} />
                      <button type="button" className="adm-button adm-button-primary" onClick={() => void enableTwoFa()} disabled={busy === '2fa-enable' || twoFaCode.trim().length < 6}>{busy === '2fa-enable' ? 'Verifying…' : 'Turn on 2FA'}</button>
                    </div>
                  </div>
                </div>
              ) : !admin.twoFactorEnabled ? (
                <div className="feat-row"><button type="button" className="adm-button adm-button-primary" onClick={() => void startTwoFa()} disabled={busy === '2fa-setup'}>{busy === '2fa-setup' ? 'Preparing…' : 'Set up 2FA with QR'}</button><span className="feat-muted">Login alerts and recovery codes are handled by the admin login flow.</span></div>
              ) : (
                <div className="feat-row">
                  <button type="button" className="adm-button adm-button-ghost" onClick={() => void run('2fa-disable', async () => { const password = window.prompt('Enter your admin password to turn off 2FA:'); if (!password) return; const p = await adminApi<{ message: string }>('/me/2fa/disable', { method: 'POST', body: JSON.stringify({ password }) }); return p.message; })}>Turn off 2FA</button>
                  <span className="feat-muted">Recovery codes are generated when 2FA is enabled; use one if you lose your authenticator.</span>
                </div>
              )}
              {recoveryCodes.length ? (
                <div className="feat-version-box">
                  <strong>Recovery codes — copy these now, they are shown once</strong>
                  <div className="feat-row" style={{ marginTop: 8 }}>{recoveryCodes.map((code) => <code key={code} className="feat-chip is-amber">{code}</code>)}</div>
                </div>
              ) : null}
            </div>
          ) : (
            <span className="feat-muted">You are signed in with the environment super admin (ADMIN_EMAIL / ADMIN_PASSWORD). Create a database admin account below to use 2FA, recovery codes and custom permissions.</span>
          )}
        </div>

        {team ? (
          <>
            <div className="feat-row" style={{ marginBottom: 14 }}><span className="feat-chip is-green">Env super admin · {team.envAdmin.email}</span></div>
            <form className="feat-inline-form" onSubmit={createAdmin} style={{ marginBottom: 18 }}>
              <label className="feat-label">Name<input className="feat-input" value={adminName} onChange={(event) => setAdminName(event.target.value)} placeholder="Support person" required /></label>
              <label className="feat-label">Email<input className="feat-input" type="email" value={adminEmail} onChange={(event) => setAdminEmail(event.target.value)} placeholder="support@storybook.app" required /></label>
              <label className="feat-label">Temporary password<input className="feat-input" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>
              <label className="feat-label">Role
                <select className="feat-input" value={adminRole} onChange={(event) => setAdminRole(event.target.value)}>{Object.entries(team.roles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
              </label>
              <button type="submit" className="adm-button adm-button-primary" disabled={busy === 'admin-create'}>Create account</button>
            </form>
            {team.items.length ? (
              <div className="feat-stack">
                {team.items.map((account) => (
                  <article key={account.id} className="feat-version-box feat-stack">
                    <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                      <div><strong>{account.name}</strong> <span className="feat-muted">{account.email}</span><br /><small style={{ color: '#64748b' }}>{account.roleLabel} · last login {account.lastLoginAt ? formatDateTime(account.lastLoginAt) : 'never'}</small></div>
                      <AdminBadge tone={account.active ? 'success' : 'neutral'}>{account.active ? 'Active' : 'Disabled'}</AdminBadge>
                    </div>
                    <div className="feat-row">
                      <select className="feat-input" value={account.role} onChange={(event) => void updateAdmin(account, { role: event.target.value })} style={{ maxWidth: 170 }}>{Object.entries(team.roles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
                      <button type="button" className="adm-button adm-button-ghost" onClick={() => togglePermPanel(account)}>{permOpen === account.id ? 'Hide permissions' : 'Permissions grid'}</button>
                      <button type="button" className="adm-button adm-button-ghost" onClick={() => void updateAdmin(account, { active: !account.active })}>{account.active ? 'Disable' : 'Enable'}</button>
                      <button type="button" className="adm-button adm-button-danger-solid" onClick={() => deleteAdmin(account)}>Remove</button>
                    </div>
                    {permOpen === account.id ? (
                      <div className="feat-stack">
                        <p className="feat-muted" style={{ margin: 0 }}>Leave every module on “Default” to use the role’s built-in access, or set a custom grid. “Edit” includes viewing; “all” controls every module.</p>
                        <div className="feat-grid" style={{ gap: 8 }}>
                          {['all', ...modules].map((moduleKey) => (
                            <label key={moduleKey} className="feat-label" style={{ textTransform: 'capitalize' }}>
                              {moduleKey === 'all' ? 'All modules' : moduleKey.replace(/-/g, ' ')}
                              <select
                                className="feat-input"
                                value={(permDrafts[account.id] ?? {})[moduleKey] ?? ''}
                                onChange={(event) => setPermDrafts((current) => ({ ...current, [account.id]: { ...(current[account.id] ?? {}), [moduleKey]: event.target.value } }))}
                              >
                                <option value="">Default</option>
                                <option value="view">View</option>
                                <option value="edit">Edit</option>
                              </select>
                            </label>
                          ))}
                        </div>
                        <div className="feat-row"><button type="button" className="adm-button adm-button-primary" onClick={() => void savePermissions(account)} disabled={Boolean(busy)}>Save permissions</button></div>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : <AdminEmpty title="No extra admin accounts" description="Create scoped accounts above for support, moderation or finance teammates." />}
          </>
        ) : <AdminEmpty title="Admin accounts unavailable" description="Only super admins can view the admin team." />}
      </section>
    </>
  );
}
