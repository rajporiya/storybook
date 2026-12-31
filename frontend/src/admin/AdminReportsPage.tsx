import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminApi, formatDateTime } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader } from './components';
import { useAdmin } from './context';

type ReportItem = {
  id: string;
  name: string;
  frequency: string;
  emails: string[];
  format: string;
  section: string;
  active: boolean;
  nextRunAt: string | null;
  lastRunAt: string | null;
  createdAt: string;
};
type RunItem = { id: string; name: string; token: string; createdAt: string; emailedTo: string[] };

export function AdminScheduledReportsPage() {
  const { toast } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ReportItem[]>([]);
  const [runs, setRuns] = useState<RunItem[]>([]);
  const [name, setName] = useState('Weekly owner report');
  const [frequency, setFrequency] = useState('weekly');
  const [emails, setEmails] = useState('');
  const [format, setFormat] = useState('both');
  const [section, setSection] = useState('kpi');
  const [busy, setBusy] = useState('');
  const [lastRun, setLastRun] = useState<{ token: string; message: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await adminApi<{ items: ReportItem[]; runs: RunItem[] }>('/reportsched');
      setItems(payload.items);
      setRuns(payload.runs);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load scheduled reports');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const createReport = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy('create');
    try {
      await adminApi('/reportsched', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          frequency,
          emails: emails.split(',').map((item) => item.trim()).filter(Boolean),
          format,
          section,
          active: true,
        }),
      });
      toast('Scheduled report created');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create that report');
    } finally {
      setBusy('');
    }
  };

  const runNow = async (item: ReportItem) => {
    setBusy(`run-${item.id}`);
    try {
      const payload = await adminApi<{ token: string; message: string }>(`/reportsched/${item.id}/run`, { method: 'POST' });
      setLastRun({ token: payload.token, message: payload.message });
      toast(payload.message);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not run that report');
    } finally {
      setBusy('');
    }
  };

  const toggle = async (item: ReportItem) => {
    try {
      await adminApi(`/reportsched/${item.id}`, { method: 'PATCH', body: JSON.stringify({ active: !item.active }) });
      setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, active: !entry.active } : entry)));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update that report');
    }
  };

  const remove = async (item: ReportItem) => {
    if (!window.confirm(`Delete scheduled report "${item.name}"?`)) return;
    try {
      await adminApi(`/reportsched/${item.id}`, { method: 'DELETE' });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that report');
    }
  };

  if (loading && !items.length) return <AdminLoading label="Loading scheduled reports…" />;

  return (
    <>
      <AdminPageHeader
        eyebrow="Scheduled reports"
        title="KPI reports to your inbox"
        description="Daily, weekly or monthly platform reports (CSV + PDF) emailed to the owner and team, with a shareable read-only snapshot link for every run."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh</button>}
      />

      <div className="feat-grid" style={{ alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Scheduled reports</h2><p className="adm-panel-sub">The scheduler checks hourly and queues due reports as durable jobs.</p></div><AdminBadge tone="accent">{items.length}</AdminBadge></div>
          {items.length ? (
            <div className="feat-stack">
              {items.map((item) => (
                <article key={item.id} className="feat-version-box feat-stack">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <strong>{item.name}</strong>
                      <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#64748b' }}>
                        {item.frequency} · {item.section} · {item.format} · {item.emails.length ? item.emails.join(', ') : 'no email recipients (snapshot only)'}
                      </p>
                      <small style={{ color: '#64748b' }}>{item.lastRunAt ? `Last run ${formatDateTime(item.lastRunAt)}` : 'Never run'}{item.nextRunAt ? ` · next ${formatDateTime(item.nextRunAt)}` : ' · paused'}</small>
                    </div>
                    <AdminBadge tone={item.active ? 'success' : 'neutral'}>{item.active ? 'Active' : 'Paused'}</AdminBadge>
                  </div>
                  <div className="feat-row">
                    <button type="button" className="adm-button adm-button-primary" disabled={busy === `run-${item.id}`} onClick={() => void runNow(item)}>{busy === `run-${item.id}` ? 'Generating…' : 'Run now'}</button>
                    <button type="button" className="adm-button adm-button-ghost" onClick={() => void toggle(item)}>{item.active ? 'Pause' : 'Activate'}</button>
                    <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void remove(item)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <AdminEmpty title="No scheduled reports yet" description="Create your first report on the right — nothing is emailed until nextRunAt arrives or you click Run now." />}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">New report</h2><p className="adm-panel-sub">Emails need SMTP configured; without it the run still produces a snapshot link.</p></div></div>
          <form className="feat-stack" onSubmit={createReport}>
            <label className="feat-label">Report name<input className="feat-input" value={name} onChange={(event) => setName(event.target.value)} required /></label>
            <div className="feat-inline-form">
              <label className="feat-label">Frequency
                <select className="feat-input" value={frequency} onChange={(event) => setFrequency(event.target.value)}>
                  <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
                </select>
              </label>
              <label className="feat-label">Format
                <select className="feat-input" value={format} onChange={(event) => setFormat(event.target.value)}>
                  <option value="both">CSV + PDF</option><option value="csv">CSV only</option><option value="pdf">PDF only</option>
                </select>
              </label>
              <label className="feat-label">Section
                <select className="feat-input" value={section} onChange={(event) => setSection(event.target.value)}>
                  <option value="kpi">Platform KPIs</option><option value="revenue">Revenue</option><option value="moderation">Moderation</option>
                </select>
              </label>
            </div>
            <label className="feat-label">Recipients (comma-separated emails)<input className="feat-input" value={emails} onChange={(event) => setEmails(event.target.value)} placeholder="owner@yourdomain.com, ops@yourdomain.com" /></label>
            <div className="feat-row" style={{ justifyContent: 'flex-end' }}><button type="submit" className="adm-button adm-button-primary" disabled={busy === 'create' || !name.trim()}>{busy === 'create' ? 'Saving…' : 'Create report'}</button></div>
          </form>

          {lastRun ? (
            <div className="feat-version-box feat-stack" style={{ marginTop: 14 }}>
              <strong>Latest manual run</strong>
              <p style={{ margin: 0, fontSize: 13 }}>{lastRun.message}</p>
              <div className="feat-row">
                <a className="adm-button adm-button-primary" href={`/report/${lastRun.token}`} target="_blank" rel="noreferrer">Open snapshot link</a>
                <button type="button" className="adm-button adm-button-ghost" onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/report/${lastRun.token}`).then(() => toast('Snapshot link copied'))}>Copy link</button>
              </div>
            </div>
          ) : null}

          {runs.length ? (
            <div style={{ marginTop: 16 }}>
              <h3 style={{ margin: '0 0 8px' }}>Recent runs</h3>
              <table className="feat-table">
                <thead><tr><th>Report</th><th>When</th><th>Emailed</th><th /></tr></thead>
                <tbody>
                  {runs.slice(0, 8).map((run) => (
                    <tr key={run.id}>
                      <td>{run.name}</td>
                      <td>{formatDateTime(run.createdAt)}</td>
                      <td>{run.emailedTo.length || '—'}</td>
                      <td><a className="adm-panel-link" href={`/report/${run.token}`} target="_blank" rel="noreferrer">Snapshot →</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      </div>
    </>
  );
}

type TranslationItem = { key: string; name: string; group: string; values: Record<string, string>; updatedAt: string; updatedBy: string };

export function AdminLocalisationPage() {
  const { toast } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [locales, setLocales] = useState<{ key: string; label: string }[]>([]);
  const [localeCounts, setLocaleCounts] = useState<Record<string, number>>({});
  const [userTotal, setUserTotal] = useState(0);
  const [items, setItems] = useState<TranslationItem[]>([]);
  const [newKey, setNewKey] = useState('');
  const [newGroup, setNewGroup] = useState('general');
  const [newName, setNewName] = useState('');
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await adminApi<{ locales: { key: string; label: string }[]; localeCounts: Record<string, number>; userTotal: number; items: TranslationItem[] }>('/localisation');
      setLocales(payload.locales);
      setLocaleCounts(payload.localeCounts);
      setUserTotal(payload.userTotal);
      setItems(payload.items);
      const nextDrafts: Record<string, Record<string, string>> = {};
      for (const item of payload.items) nextDrafts[item.key] = { ...item.values };
      setDrafts(nextDrafts);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load localisation data');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveRow = async (key: string, meta?: { name?: string; group?: string }) => {
    setBusy(key);
    try {
      const item = items.find((entry) => entry.key === key);
      await adminApi(`/localisation/${encodeURIComponent(key)}`, {
        method: 'PUT',
        body: JSON.stringify({ name: meta?.name ?? item?.name ?? '', group: meta?.group ?? item?.group ?? 'general', values: drafts[key] ?? {} }),
      });
      toast(`Saved “${key}”`);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save that translation');
    } finally {
      setBusy('');
    }
  };

  const addKey = async (event: FormEvent) => {
    event.preventDefault();
    if (!newKey.trim() || busy) return;
    const key = newKey.trim();
    setDrafts((current) => ({ ...current, [key]: current[key] ?? { en: '' } }));
    await saveRow(key, { name: newName.trim(), group: newGroup.trim() || 'general' });
    setNewKey('');
    setNewName('');
  };

  const remove = async (item: TranslationItem) => {
    if (!window.confirm(`Delete translation key "${item.key}"?`)) return;
    try {
      await adminApi(`/localisation/${encodeURIComponent(item.key)}`, { method: 'DELETE' });
      setItems((current) => current.filter((entry) => entry.key !== item.key));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that key');
    }
  };

  if (loading && !items.length && !locales.length) return <AdminLoading label="Loading localisation manager…" />;

  return (
    <>
      <AdminPageHeader
        eyebrow="Localisation manager"
        title="Strings, prompts & language adoption"
        description="Manage translated UI strings and AI prompt copy per language (English, Hindi, Gujarati, Marathi, Tamil) and see how many families use each language."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh</button>}
      />

      <section className="adm-panel" style={{ marginBottom: 20 }}>
        <div className="adm-panel-head"><div><h2 className="adm-panel-title">Language adoption</h2><p className="adm-panel-sub">Chosen in Settings → What reaches you ({userTotal} accounts).</p></div></div>
        <div className="feat-grid">
          {locales.map((locale) => {
            const count = localeCounts[locale.key] ?? 0;
            const pct = userTotal > 0 ? Math.round((count / userTotal) * 100) : 0;
            return (
              <div key={locale.key} className="feat-version-box">
                <div className="feat-row" style={{ justifyContent: 'space-between' }}><strong>{locale.label}</strong><span className="feat-chip is-slate">{locale.key}</span></div>
                <div className="feat-stat"><strong>{count}</strong><small>{pct}% of accounts</small></div>
                <div className="feat-progress" style={{ marginTop: 8 }}><span style={{ width: `${Math.max(pct, count ? 2 : 0)}%` }} /></div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="feat-grid" style={{ alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Translation keys</h2><p className="adm-panel-sub">Each key stores one value per locale. Empty locales fall back to English in the app.</p></div><AdminBadge tone="accent">{items.length}</AdminBadge></div>
          {items.length ? (
            <div className="feat-stack">
              {items.map((item) => (
                <article key={item.key} className="feat-version-box feat-stack">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <div><strong>{item.name || item.key}</strong> <code style={{ fontSize: 11.5, color: '#64748b' }}>{item.key}</code> <span className="feat-chip is-slate">{item.group}</span></div>
                    <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void remove(item)}>Delete</button>
                  </div>
                  <div className="feat-grid" style={{ gap: 8 }}>
                    {locales.map((locale) => (
                      <label key={locale.key} className="feat-label">
                        {locale.label} <span className="feat-muted">({locale.key})</span>
                        <input
                          className="feat-input"
                          value={drafts[item.key]?.[locale.key] ?? ''}
                          onChange={(event) => setDrafts((current) => ({ ...current, [item.key]: { ...(current[item.key] ?? {}), [locale.key]: event.target.value } }))}
                          placeholder={locale.key === 'en' ? 'English text' : 'Translation (optional)'}
                        />
                      </label>
                    ))}
                  </div>
                  <div className="feat-row" style={{ justifyContent: 'flex-end' }}>
                    <button type="button" className="adm-button adm-button-primary" disabled={busy === item.key} onClick={() => void saveRow(item.key)}>{busy === item.key ? 'Saving…' : 'Save'}</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <AdminEmpty title="No translation keys yet" description="Add your first key on the right — for example `composer.placeholder` with its Hindi and Gujarati copy." />}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Add a key</h2><p className="adm-panel-sub">Group keys by surface: dashboard, auth, emails, ai_prompts, landing…</p></div></div>
          <form className="feat-stack" onSubmit={addKey}>
            <label className="feat-label">Key<input className="feat-input" value={newKey} onChange={(event) => setNewKey(event.target.value)} placeholder="composer.placeholder" required /></label>
            <label className="feat-label">Human label<input className="feat-input" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Composer placeholder text" /></label>
            <label className="feat-label">Group<input className="feat-input" value={newGroup} onChange={(event) => setNewGroup(event.target.value)} placeholder="general" /></label>
            <div className="feat-row" style={{ justifyContent: 'flex-end' }}><button type="submit" className="adm-button adm-button-primary" disabled={!newKey.trim() || Boolean(busy)}>{busy ? 'Saving…' : 'Add key'}</button></div>
          </form>
        </section>
      </div>
    </>
  );
}
