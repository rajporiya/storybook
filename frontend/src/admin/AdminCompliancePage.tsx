import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminApi, formatDateTime } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader } from './components';
import { useAdmin } from './context';

type DataRequestRow = {
  id: string;
  type: 'export' | 'erasure';
  familyId: string | null;
  familyName: string;
  requesterEmail: string;
  requesterName: string;
  message: string;
  status: string;
  handledBy: string;
  resolution: string;
  resultFile: string;
  hasDownload: boolean;
  createdAt: string;
  completedAt: string | null;
};

type Retention = { pendingGuestMediaDays: number; rejectedContributionsDays: number; auditLogDays: number; loginEventsDays: number };
type FamilyOption = { id: string; name: string };

export function AdminCompliancePage() {
  const { toast } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<DataRequestRow[]>([]);
  const [retention, setRetention] = useState<Retention>({ pendingGuestMediaDays: 0, rejectedContributionsDays: 0, auditLogDays: 0, loginEventsDays: 0 });
  const [families, setFamilies] = useState<FamilyOption[]>([]);
  const [busy, setBusy] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [type, setType] = useState<'export' | 'erasure'>('export');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [familyId, setFamilyId] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = statusFilter ? `?status=${statusFilter}` : '';
      const [payload, familyPayload] = await Promise.all([
        adminApi<{ items: DataRequestRow[]; retention: Retention }>(`/data-requests${params}`),
        adminApi<{ items: { id: string; name: string }[] }>('/families'),
      ]);
      setItems(payload.items);
      setRetention(payload.retention);
      setFamilies((familyPayload.items ?? []).map((family) => ({ id: family.id, name: family.name })));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load compliance data');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const createRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim()) return;
    setBusy('create');
    try {
      await adminApi('/data-requests', {
        method: 'POST',
        body: JSON.stringify({ type, requesterEmail: email.trim(), requesterName: name.trim(), familyId: familyId || null, message: note.trim() }),
      });
      setEmail('');
      setName('');
      setNote('');
      setFamilyId('');
      toast('Request logged');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create that request');
    } finally {
      setBusy('');
    }
  };

  const processRequest = async (item: DataRequestRow) => {
    if (item.type === 'erasure' && !window.confirm(`Permanently erase “${item.familyName || 'the matched family'}” and all of its content + media? This cannot be undone.`)) return;
    setBusy(`process-${item.id}`);
    try {
      const payload = await adminApi<{ message: string }>(`/data-requests/${item.id}/process`, { method: 'POST' });
      toast(payload.message);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not process that request');
    } finally {
      setBusy('');
    }
  };

  const rejectRequest = async (item: DataRequestRow) => {
    const resolution = window.prompt('Reason for rejecting / note:') ?? '';
    setBusy(`reject-${item.id}`);
    try {
      await adminApi(`/data-requests/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected', resolution: resolution || 'Request could not be verified' }) });
      toast('Request rejected');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update that request');
    } finally {
      setBusy('');
    }
  };

  const downloadResult = async (item: DataRequestRow) => {
    try {
      const token = window.localStorage.getItem('zippix.admin.token');
      const response = await fetch(`/api/admin/data-requests/${item.id}/download`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = item.resultFile || 'dsar-result';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not download that result');
    }
  };

  const saveRetention = async (event: FormEvent) => {
    event.preventDefault();
    setBusy('retention');
    try {
      const payload = await adminApi<{ message: string }>('/compliance/retention', { method: 'PUT', body: JSON.stringify(retention) });
      toast(payload.message);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save retention settings');
    } finally {
      setBusy('');
    }
  };

  const setRetentionField = (key: keyof Retention, value: string) => {
    setRetention((current) => ({ ...current, [key]: Math.max(0, Number(value) || 0) }));
  };

  if (loading && !items.length && !families.length) return <AdminLoading label="Loading compliance center…" />;

  return (
    <>
      <AdminPageHeader
        eyebrow="DSAR & compliance"
        title="Compliance center"
        description="Data export and erasure request queue, one-click processing with certificates, and retention rules that clean up guest media, audit logs and login telemetry automatically."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh</button>}
      />

      <div className="feat-grid" style={{ alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">Data subject requests</h2>
              <p className="adm-panel-sub">Submitted via <code>POST /api/public/data-requests</code> or logged manually here. Exports produce a ZIP of every record + media file; erasures delete the family and write a certificate.</p>
            </div>
            <select className="feat-input" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} style={{ maxWidth: 150 }}>
              <option value="">All statuses</option><option value="open">Open</option><option value="processing">Processing</option><option value="completed">Completed</option><option value="rejected">Rejected</option>
            </select>
          </div>

          <form className="feat-version-box feat-stack" onSubmit={createRequest} style={{ marginBottom: 16 }}>
            <strong>Log a request manually</strong>
            <div className="feat-inline-form">
              <label className="feat-label">Type
                <select className="feat-input" value={type} onChange={(event) => setType(event.target.value as 'export' | 'erasure')}>
                  <option value="export">Data export</option><option value="erasure">Account / data erasure</option>
                </select>
              </label>
              <label className="feat-label">Requester email<input className="feat-input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="person@example.com" required /></label>
              <label className="feat-label">Name<input className="feat-input" value={name} onChange={(event) => setName(event.target.value)} placeholder="Optional" /></label>
              <label className="feat-label">Family
                <select className="feat-input" value={familyId} onChange={(event) => setFamilyId(event.target.value)}>
                  <option value="">Match by email automatically</option>
                  {families.map((family) => <option key={family.id} value={family.id}>{family.name}</option>)}
                </select>
              </label>
            </div>
            <div className="feat-row">
              <input className="feat-input" style={{ flex: 1 }} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Internal note (optional)" />
              <button type="submit" className="adm-button adm-button-primary" disabled={busy === 'create' || !email.trim()}>{busy === 'create' ? 'Saving…' : 'Log request'}</button>
            </div>
          </form>

          {items.length ? (
            <div className="feat-stack">
              {items.map((item) => (
                <article key={item.id} className="feat-version-box feat-stack">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <div className="feat-row">
                      <AdminBadge tone={item.type === 'erasure' ? 'danger' : 'accent'}>{item.type === 'erasure' ? 'Erasure' : 'Export'}</AdminBadge>
                      <AdminBadge tone={item.status === 'completed' ? 'success' : item.status === 'rejected' ? 'neutral' : 'warning'}>{item.status}</AdminBadge>
                      <strong>{item.familyName || item.requesterEmail}</strong>
                    </div>
                    <small style={{ color: '#64748b' }}>{formatDateTime(item.createdAt)}</small>
                  </div>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>
                    {item.requesterName ? `${item.requesterName} · ` : ''}{item.requesterEmail}{item.familyId ? <> · <a className="adm-panel-link" href={`/admin/families/${item.familyId}`}>Open family</a></> : ' (no family linked)'}
                    {item.message ? <><br />{item.message}</> : null}
                  </p>
                  {item.resolution ? <p className="feat-muted" style={{ margin: 0 }}>{item.resolution}{item.completedAt ? ` · ${formatDateTime(item.completedAt)}` : ''}{item.handledBy ? ` · by ${item.handledBy}` : ''}</p> : null}
                  {item.status !== 'completed' && item.status !== 'rejected' ? (
                    <div className="feat-row">
                      <button type="button" className="adm-button adm-button-primary" disabled={busy === `process-${item.id}`} onClick={() => void processRequest(item)}>
                        {busy === `process-${item.id}` ? 'Processing…' : item.type === 'export' ? 'Build export ZIP' : 'Erase family & certify'}
                      </button>
                      <button type="button" className="adm-button adm-button-ghost" disabled={busy === `reject-${item.id}`} onClick={() => void rejectRequest(item)}>Reject</button>
                    </div>
                  ) : item.hasDownload ? (
                    <div className="feat-row">
                      <button type="button" className="adm-button adm-button-primary" onClick={() => void downloadResult(item)}>Download {item.resultFile}</button>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          ) : <AdminEmpty title="No data requests" description="Export and erasure requests from families will appear here." />}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Retention policy</h2><p className="adm-panel-sub">Applied hourly by the scheduler. 0 = keep forever. Retention sweeps never delete approved family memories — only guest attachments in pending/rejected submissions.</p></div></div>
          <form className="feat-stack" onSubmit={saveRetention}>
            <label className="feat-label">Pending guest media older than (days)<input className="feat-input" type="number" min={0} max={3650} value={retention.pendingGuestMediaDays} onChange={(event) => setRetentionField('pendingGuestMediaDays', event.target.value)} /></label>
            <label className="feat-label">Rejected guest contributions older than (days)<input className="feat-input" type="number" min={0} max={3650} value={retention.rejectedContributionsDays} onChange={(event) => setRetentionField('rejectedContributionsDays', event.target.value)} /></label>
            <label className="feat-label">Audit log entries older than (days)<input className="feat-input" type="number" min={0} max={3650} value={retention.auditLogDays} onChange={(event) => setRetentionField('auditLogDays', event.target.value)} /></label>
            <label className="feat-label">Login events older than (days)<input className="feat-input" type="number" min={0} max={3650} value={retention.loginEventsDays} onChange={(event) => setRetentionField('loginEventsDays', event.target.value)} /></label>
            <div className="feat-row"><button type="submit" className="adm-button adm-button-primary" disabled={busy === 'retention'}>{busy === 'retention' ? 'Saving…' : 'Save retention policy'}</button></div>
          </form>
        </section>
      </div>
    </>
  );
}
