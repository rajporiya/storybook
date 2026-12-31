import { useCallback, useEffect, useState } from 'react';
import { adminApi, formatDateTime, timeAgo } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader, AdminStatCard } from './components';
import { useAdmin } from './context';

type Alert = { id: string; type: string; severity: 'info' | 'warning' | 'high'; title: string; detail: string; ip: string; email: string; familyId: string | null; userId: string | null; createdAt: string };
type Risk = { familyId: string; familyName: string; plan: string; score: number; reasons: string[]; storagePct: number; members: number; lastActivity: string | null };
type LoginEvent = { id: string; email: string; scope: string; success: boolean; reason: string; ip: string; userAgent: string; userName: string; createdAt: string };
type SecurityData = {
  alerts: Alert[];
  resolved: { id: string; title: string; resolvedBy: string; resolvedAt: string }[];
  riskFamilies: Risk[];
  loginEvents: LoginEvent[];
  failedLogins: { id: string; email: string; reason: string; ip: string; createdAt: string }[];
  ipAllowlist: string[];
  activeSessions24h: number;
};

export function AdminSecurityPage() {
  const { toast } = useAdmin();
  const [data, setData] = useState<SecurityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [allowText, setAllowText] = useState('');
  const [busy, setBusy] = useState('');
  const [sessionUserId, setSessionUserId] = useState('');
  const [sessions, setSessions] = useState<{ sid: string; userAgent: string; ip: string; createdAt: string; lastSeenAt: string; revokedAt: string | null }[]>([]);
  const [sessionBusy, setSessionBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await adminApi<SecurityData>('/security');
      setData(payload);
      setAllowText((payload.ipAllowlist ?? []).join(', '));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load the security center');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const resolveAlert = async (alert: Alert) => {
    try {
      await adminApi(`/security/alerts/${alert.id}`, { method: 'PATCH' });
      setData((current) => (current ? { ...current, alerts: current.alerts.filter((item) => item.id !== alert.id) } : current));
      toast('Alert resolved');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not resolve that alert');
    }
  };

  const saveAllowlist = async () => {
    if (busy) return;
    setBusy('allowlist');
    try {
      const list = allowText.split(',').map((item) => item.trim()).filter(Boolean);
      const payload = await adminApi<{ message: string }>('/security/settings', { method: 'PUT', body: JSON.stringify({ ipAllowlist: list }) });
      toast(payload.message);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save the allowlist');
    } finally {
      setBusy('');
    }
  };

  const lookupSessions = async () => {
    if (!sessionUserId.trim() || sessionBusy) return;
    setSessionBusy(true);
    try {
      const payload = await adminApi<{ items: typeof sessions }>(`/users/${sessionUserId.trim()}/sessions`);
      setSessions(payload.items);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load sessions — check the user ID');
    } finally {
      setSessionBusy(false);
    }
  };

  const revokeSession = async (sid: string) => {
    try {
      await adminApi(`/users/${sessionUserId.trim()}/sessions/${sid}`, { method: 'DELETE' });
      setSessions((current) => current.map((item) => (item.sid === sid ? { ...item, revokedAt: new Date().toISOString() } : item)));
      toast('Device session revoked');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not revoke that session');
    }
  };

  if (loading && !data) return <AdminLoading label="Loading the security center…" />;

  if (!data) {
    return (<><AdminPageHeader eyebrow="Security" title="Security center" description="Alerts, risk scores and sign-in activity." /><div className="adm-panel"><AdminEmpty title="Security data unavailable" description="Try again in a moment." /></div></>);
  }

  const highCount = data.alerts.filter((alert) => alert.severity === 'high').length;

  return (
    <>
      <AdminPageHeader
        eyebrow="Device, session & risk control"
        title="Security center"
        description="Suspicious-activity alerts, per-family risk scores, sign-in history, failed-login bursts, device sessions and the admin IP allowlist."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh</button>}
      />

      <section className="adm-stats-grid">
        <AdminStatCard label="Open alerts" value={data.alerts.length} hint={`${highCount} high severity`} icon={<span>🚨</span>} accent />
        <AdminStatCard label="Families at risk" value={data.riskFamilies.length} hint="Scored from churn, billing, moderation and inactivity signals" icon={<span>⚠️</span>} />
        <AdminStatCard label="Sessions (24h)" value={data.activeSessions24h} hint="Active device sessions seen in the last day" icon={<span>💻</span>} />
        <AdminStatCard label="Failed logins (recent)" value={data.failedLogins.length} hint="Last 60 failed attempts" icon={<span>🔐</span>} />
      </section>

      <div className="feat-grid" style={{ marginTop: 20, alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Suspicious-activity alerts</h2><p className="adm-panel-sub">Repeated failed logins, rapid signups and guest-link/wall spam bursts trigger these automatically.</p></div><AdminBadge tone={data.alerts.length ? 'danger' : 'success'}>{data.alerts.length} open</AdminBadge></div>
          {data.alerts.length ? (
            <div className="feat-stack">
              {data.alerts.map((alert) => (
                <article key={alert.id} className="feat-version-box feat-stack">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <div className="feat-row">
                      <AdminBadge tone={alert.severity === 'high' ? 'danger' : alert.severity === 'warning' ? 'warning' : 'neutral'}>{alert.severity}</AdminBadge>
                      <strong>{alert.title}</strong>
                    </div>
                    <small style={{ color: '#64748b' }}>{timeAgo(alert.createdAt)}</small>
                  </div>
                  {alert.detail ? <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>{alert.detail}</p> : null}
                  <div className="feat-row">
                    {alert.familyId ? <a className="adm-button adm-button-ghost" href={`/admin/families/${alert.familyId}`}>Open family</a> : null}
                    <button type="button" className="adm-button adm-button-primary" onClick={() => void resolveAlert(alert)}>Mark resolved</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <AdminEmpty title="No open alerts" description="Nothing suspicious right now. Bursts of failed logins or spam appear here automatically." />}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Admin IP allowlist</h2><p className="adm-panel-sub">When not empty, only these IP addresses can reach /api/admin. Applies to everyone, including the env super admin.</p></div></div>
          <div className="feat-stack">
            <textarea className="feat-textarea" rows={2} value={allowText} onChange={(event) => setAllowText(event.target.value)} placeholder="203.0.113.4, 198.51.100.20 — comma separated. Leave empty to allow all." />
            <div className="feat-row">
              <button type="button" className="adm-button adm-button-primary" onClick={() => void saveAllowlist()} disabled={busy === 'allowlist'}>{busy === 'allowlist' ? 'Saving…' : 'Save allowlist'}</button>
              <span className="feat-muted">Warning: add your own IP before saving or you will lock yourself out.</span>
            </div>
          </div>

          <hr className="feat-divider" style={{ margin: '18px 0' }} />
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Device sessions lookup</h2><p className="adm-panel-sub">Paste a user ID to list their devices and sign out any session.</p></div></div>
          <div className="feat-row" style={{ marginBottom: 10 }}>
            <input className="feat-input" style={{ maxWidth: 280 }} value={sessionUserId} onChange={(event) => setSessionUserId(event.target.value)} placeholder="24-character user ID" />
            <button type="button" className="adm-button adm-button-primary" onClick={() => void lookupSessions()} disabled={sessionBusy || !sessionUserId.trim()}>{sessionBusy ? 'Loading…' : 'List sessions'}</button>
          </div>
          {sessions.length ? (
            <div className="feat-stack">
              {sessions.map((session) => (
                <div key={session.sid} className="feat-version-box feat-row" style={{ justifyContent: 'space-between' }}>
                  <div style={{ fontSize: 12.5 }}>
                    <strong>{session.userAgent || 'Unknown device'}</strong>
                    <div className="feat-muted">{session.ip || '—'} · started {formatDateTime(session.createdAt)} · seen {formatDateTime(session.lastSeenAt)}</div>
                  </div>
                  {session.revokedAt ? <AdminBadge tone="neutral">Revoked</AdminBadge> : <button type="button" className="adm-button adm-button-ghost" onClick={() => void revokeSession(session.sid)}>Revoke</button>}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      </div>

      <section className="adm-panel" style={{ marginTop: 20 }}>
        <div className="adm-panel-head"><div><h2 className="adm-panel-title">Family risk scores</h2><p className="adm-panel-sub">Heuristic 0–100 score from trial/billing/dunning, inactivity, missing memories, single-member families, moderation reports and suspensions.</p></div><AdminBadge tone="warning">{data.riskFamilies.length}</AdminBadge></div>
        {data.riskFamilies.length ? (
          <table className="feat-table">
            <thead><tr><th>Family</th><th>Plan</th><th>Score</th><th>Signals</th><th>Storage</th><th>Last activity</th></tr></thead>
            <tbody>
              {data.riskFamilies.map((risk) => (
                <tr key={risk.familyId}>
                  <td><a className="adm-panel-link" href={`/admin/families/${risk.familyId}`}>{risk.familyName}</a><br /><small style={{ color: '#64748b' }}>{risk.members} member(s)</small></td>
                  <td>{risk.plan}</td>
                  <td><AdminBadge tone={risk.score >= 50 ? 'danger' : 'warning'}>{risk.score}</AdminBadge></td>
                  <td>{risk.reasons.join(' · ')}</td>
                  <td>{risk.storagePct}%</td>
                  <td>{risk.lastActivity ? timeAgo(risk.lastActivity) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <AdminEmpty title="No families flagged" description="Families with risk signals will be listed here." />}
      </section>

      <div className="feat-grid" style={{ marginTop: 20, alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Recent sign-in activity</h2><p className="adm-panel-sub">Successful, failed, 2FA and admin sign-ins with IP and device.</p></div></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="feat-table">
              <thead><tr><th>When</th><th>Account</th><th>Scope</th><th>Result</th><th>IP</th></tr></thead>
              <tbody>
                {data.loginEvents.slice(0, 40).map((event) => (
                  <tr key={event.id}>
                    <td>{formatDateTime(event.createdAt)}</td>
                    <td>{event.userName || event.email}<br /><small style={{ color: '#64748b' }}>{event.email}</small></td>
                    <td>{event.scope}</td>
                    <td><AdminBadge tone={event.success ? 'success' : 'danger'}>{event.success ? 'ok' : event.reason || 'failed'}</AdminBadge></td>
                    <td>{event.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Failed login bursts</h2><p className="adm-panel-sub">Recent failed attempts (most frequent are auto-alerted to the left).</p></div></div>
          {data.failedLogins.length ? (
            <table className="feat-table">
              <thead><tr><th>When</th><th>Email</th><th>Reason</th><th>IP</th></tr></thead>
              <tbody>
                {data.failedLogins.slice(0, 25).map((event) => (
                  <tr key={event.id}>
                    <td>{formatDateTime(event.createdAt)}</td>
                    <td>{event.email}</td>
                    <td>{event.reason}</td>
                    <td>{event.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <AdminEmpty title="No failed attempts" description="Failed sign-in attempts will show here." />}
        </section>
      </div>
    </>
  );
}
