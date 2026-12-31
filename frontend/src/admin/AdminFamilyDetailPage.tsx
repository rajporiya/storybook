import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from '@tanstack/react-router';
import { adminApi, formatBytes, formatDate, formatDateTime, formatLimitMb, formatMoney } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader, AdminStatCard } from './components';
import { useAdmin } from './context';

type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
  joinedAt: string;
  lastActiveAt: string | null;
  suspended: boolean;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  trialEndsAt: string | null;
  storageLimitMb: number | null;
  isOwner: boolean;
  sessionCount: number;
};

type Summary = {
  family: {
    id: string;
    name: string;
    plan: string;
    planStatus: string | null;
    billingCycle: string | null;
    planRenewsAt: string | null;
    premium: boolean;
    inviteCode: string;
    storageLimitMb: number | null;
    createdAt: string;
    flags: Record<string, boolean>;
    razorpaySubscriptionId: string;
  };
  members: Member[];
  supportNotes: { id: string; memberName: string; memberId: string; by: string; note: string; createdAt: string }[];
  storage: { usedBytes: number; limitMb: number; planLimitMb: number; percent: number };
  counts: Record<string, number>;
  books: { id: string; title: string; status: string; pages: number; createdAt: string }[];
  payments: { id: string; orderId: string; paymentId: string; kind: string; amount: number; currency: string; status: string; createdAt: string; paidAt: string | null }[];
  invoices: { id: string; number: string; kind: string; amount: number; currency: string; status: string; createdAt: string; paymentId: string }[];
  subscription: { plan: string; status: string; amount: number; currency: string; currentEnd: string; cancelAtPeriodEnd: boolean; id: string } | null;
  flags: { key: string; label: string; global: boolean; effective: boolean; override?: boolean }[];
  tasks: { id: string; title: string; note: string; dueAt: string | null; assignedTo: string; createdAt: string }[];
  dataRequests: { id: string; type: string; status: string; createdAt: string }[];
  sessions: { sid: string; userId: string; userAgent: string; ip: string; lastSeenAt: string; createdAt: string }[];
  activity: { at: string; kind: string; text: string }[];
  risk: { score: number; reasons: string[] } | null;
};

export function AdminFamilyDetailPage() {
  const params = useParams({ strict: false }) as unknown as { id?: string };
  const familyId = params.id ?? '';
  const { toast } = useAdmin();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [trialDays, setTrialDays] = useState('7');
  const [storageMb, setStorageMb] = useState('');
  const [premiumDays, setPremiumDays] = useState('30');
  const [warnMessage, setWarnMessage] = useState('');
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [openSessionsFor, setOpenSessionsFor] = useState('');
  const [memberSessions, setMemberSessions] = useState<Record<string, { sid: string; userAgent: string; ip: string; lastSeenAt: string }[]>>({});

  const load = useCallback(async (quiet = false) => {
    if (!familyId) return;
    if (!quiet) setLoading(true);
    setError('');
    try {
      const payload = await adminApi<Summary>(`/families/${familyId}/summary`);
      setSummary(payload);
      setStorageMb(payload.family.storageLimitMb != null ? String(payload.family.storageLimitMb) : '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this family');
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (key: string, action: () => Promise<string | void>) => {
    if (busy) return;
    setBusy(key);
    setMessage('');
    try {
      const result = await action();
      if (result) setMessage(result);
      await load(true);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That action failed');
    } finally {
      setBusy('');
    }
  };

  const buildNoteTask = (member: Member, note: string) => `Follow up with ${member.name} (${member.email}): ${note}`;

  if (loading && !summary) return <AdminLoading label="Loading the family workspace…" />;
  if (!summary) {
    return (
      <>
        <AdminPageHeader eyebrow="Support" title="Family workspace" description="One page for every record and action." />
        <div className="adm-panel"><AdminEmpty title="Could not open this family" description={error} action={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Try again</button>} /></div>
      </>
    );
  }

  const { family, members, storage, counts } = summary;
  const riskTone = (summary.risk?.score ?? 0) >= 50 ? 'danger' : (summary.risk?.score ?? 0) >= 25 ? 'warning' : 'neutral';

  return (
    <>
      <AdminPageHeader
        eyebrow="Family 360° workspace"
        title={family.name}
        description={`Created ${formatDate(family.createdAt)} · invite code ${family.inviteCode} · ${members.length} member${members.length === 1 ? '' : 's'}`}
        actions={
          <>
            <a className="adm-button adm-button-ghost" href="/admin/families">← All families</a>
            <button type="button" className="adm-button adm-button-primary" onClick={() => void load(true)}>Refresh</button>
          </>
        }
      />

      <div className="feat-row" style={{ marginBottom: 14 }}>
        <AdminBadge tone={family.premium ? 'accent' : 'neutral'}>{family.plan === 'premium' ? 'Premium' : 'Free'}</AdminBadge>
        {family.billingCycle ? <AdminBadge tone="neutral">{family.billingCycle}</AdminBadge> : null}
        {family.planStatus ? <AdminBadge tone={family.planStatus === 'active' ? 'success' : family.planStatus === 'past_due' ? 'danger' : 'warning'}>{family.planStatus}</AdminBadge> : null}
        {family.planRenewsAt ? <span className="feat-muted">Renews {formatDate(family.planRenewsAt)}</span> : null}
        {summary.risk ? <AdminBadge tone={riskTone}>Risk {summary.risk.score}/100</AdminBadge> : <AdminBadge tone="success">No major risk</AdminBadge>}
        {summary.risk?.reasons.map((reason) => <span key={reason} className="feat-chip is-amber">{reason}</span>)}
      </div>

      {message ? <p className="feat-ok" role="status">{message}</p> : null}

      <section className="adm-stats-grid">
        <AdminStatCard label="Memories" value={counts.memories} hint={`${counts.voiceNotes} voice notes · ${counts.lovedOnes} loved ones`} icon={<span>📖</span>} accent />
        <AdminStatCard label="Media" value={counts.mediaFiles} hint={`${formatBytes(counts.mediaBytes)} · ${counts.albums} albums · ${counts.libraryPhotos} library photos`} icon={<span>🖼</span>} />
        <AdminStatCard label="Storage" value={`${storage.percent}%`} hint={`${formatBytes(storage.usedBytes)} of ${formatLimitMb(storage.limitMb)} (plan ${formatLimitMb(storage.planLimitMb)})`} icon={<span>💾</span>} />
        <AdminStatCard label="Engagement" value={`${counts.memories + counts.voiceNotes + counts.booksReady}`} hint={`${counts.booksReady} books · ${counts.guestInvites} guest links (${counts.pendingGuest} waiting) · ${counts.publicStories} public stories`} icon={<span>✨</span>} />
      </section>

      <div className="feat-grid" style={{ marginTop: 20, alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Quick actions</h2><p className="adm-panel-sub">Everything support needs without leaving this page.</p></div></div>
          <div className="feat-stack">
            <div className="feat-version-box feat-row">
              <label className="feat-label" style={{ maxWidth: 120 }}>Extend trial (days)
                <input className="feat-input" type="number" min={1} max={365} value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
              </label>
              <button type="button" className="adm-button adm-button-primary" disabled={busy === 'trial'} onClick={() => void act('trial', async () => {
                const r = await adminApi<{ message: string }>(`/families/${familyId}/extend-trial`, { method: 'POST', body: JSON.stringify({ days: Number(trialDays) || 7 }) });
                return r.message;
              })}>{busy === 'trial' ? 'Extending…' : 'Extend trial'}</button>
            </div>

            <div className="feat-version-box feat-row">
              <label className="feat-label" style={{ maxWidth: 160 }}>Family storage cap (MB)
                <input className="feat-input" type="number" min={1} value={storageMb} onChange={(e) => setStorageMb(e.target.value)} placeholder="Plan default" />
              </label>
              <button type="button" className="adm-button adm-button-primary" disabled={busy === 'storage'} onClick={() => void act('storage', async () => {
                const value = storageMb.trim() === '' ? 0 : Number(storageMb);
                const r = await adminApi<{ message: string }>(`/families/${familyId}/storage`, { method: 'POST', body: JSON.stringify({ storageLimitMb: value }) });
                return r.message;
              })}>{busy === 'storage' ? 'Saving…' : 'Save limit'}</button>
            </div>

            <div className="feat-version-box feat-row">
              <label className="feat-label" style={{ maxWidth: 140 }}>Gift Premium (days, 0 = lifetime)
                <input className="feat-input" type="number" min={0} max={3650} value={premiumDays} onChange={(e) => setPremiumDays(e.target.value)} />
              </label>
              <button type="button" className="adm-button adm-button-primary" disabled={busy === 'premium'} onClick={() => void act('premium', async () => {
                const r = await adminApi<{ message: string }>(`/families/${familyId}/grant-premium`, { method: 'POST', body: JSON.stringify({ days: Number(premiumDays) || 0 }) });
                return r.message;
              })}>{busy === 'premium' ? 'Gifting…' : 'Gift Premium'}</button>
            </div>

            <div className="feat-version-box feat-stack">
              <label className="feat-label">Send a warning / notice to the family
                <textarea className="feat-textarea" rows={2} value={warnMessage} onChange={(e) => setWarnMessage(e.target.value)} placeholder="Explain what needs attention. Sent as an in-app notification and email." />
              </label>
              <div><button type="button" className="adm-button adm-button-ghost" disabled={busy === 'warn' || warnMessage.trim().length < 5} onClick={() => void act('warn', async () => {
                const r = await adminApi<{ message: string }>(`/families/${familyId}/warn`, { method: 'POST', body: JSON.stringify({ message: warnMessage.trim() }) });
                setWarnMessage('');
                return r.message;
              })}>{busy === 'warn' ? 'Sending…' : 'Send warning'}</button></div>
            </div>

            <div className="feat-version-box feat-stack">
              <strong>Feature flags for this family</strong>
              {summary.flags.length ? summary.flags.map((flag) => (
                <div key={flag.key} className="feat-row" style={{ justifyContent: 'space-between' }}>
                  <span><strong>{flag.label}</strong> <code style={{ fontSize: 11.5, color: '#64748b' }}>{flag.key}</code> <span className="feat-muted">· global {flag.global ? 'on' : 'off'} · effective {flag.effective ? 'on' : 'off'}</span></span>
                  <select
                    className="feat-input"
                    style={{ maxWidth: 130 }}
                    value={flag.override === true ? 'on' : flag.override === false ? 'off' : 'default'}
                    onChange={(e) => void act(`flag-${flag.key}`, async () => {
                      const value = e.target.value === 'default' ? null : e.target.value === 'on';
                      await adminApi(`/families/${familyId}/flags`, { method: 'PATCH', body: JSON.stringify({ flags: { [flag.key]: value } }) });
                      return `${flag.label} override updated`;
                    })}
                  >
                    <option value="default">Default</option>
                    <option value="on">Force on</option>
                    <option value="off">Force off</option>
                  </select>
                </div>
              )) : <p className="feat-muted" style={{ margin: 0 }}>No feature flags defined yet — create them in Operations &amp; team.</p>}
            </div>

            <form className="feat-version-box feat-row" onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (!taskTitle.trim()) return;
              void act('task', async () => {
                await adminApi('/pipeline/tasks', { method: 'POST', body: JSON.stringify({ title: taskTitle.trim(), familyId, dueAt: taskDue ? new Date(`${taskDue}T09:00:00`).toISOString() : null }) });
                setTaskTitle('');
                setTaskDue('');
                return 'Follow-up task added';
              });
            }}>
              <label className="feat-label" style={{ flex: 1 }}>Add follow-up task
                <input className="feat-input" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="e.g. Call about first memory" />
              </label>
              <label className="feat-label" style={{ maxWidth: 150 }}>Due
                <input className="feat-input" type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
              </label>
              <button type="submit" className="adm-button adm-button-primary" disabled={busy === 'task' || !taskTitle.trim()}>{busy === 'task' ? 'Saving…' : 'Add'}</button>
            </form>
            {summary.tasks.length ? (
              <div className="feat-stack">
                {summary.tasks.map((task) => (
                  <div key={task.id} className="feat-row" style={{ justifyContent: 'space-between', fontSize: 13 }}>
                    <span><strong>{task.title}</strong>{task.dueAt ? <span className="feat-muted"> · due {formatDate(task.dueAt)}</span> : null}</span>
                    <button type="button" className="adm-button adm-button-ghost" onClick={() => void act(`task-${task.id}`, async () => {
                      await adminApi(`/pipeline/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ done: true }) });
                      return 'Task completed';
                    })}>Done</button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Members</h2><p className="adm-panel-sub">Accounts, sessions and support notes.</p></div></div>
          <div className="feat-stack">
            {members.map((member) => (
              <article key={member.id} className="feat-version-box feat-stack">
                <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <strong>{member.name}</strong> <span className="feat-muted">{member.email}</span>
                    <div className="feat-row" style={{ marginTop: 4 }}>
                      <AdminBadge tone={member.role === 'Owner' ? 'dark' : member.role === 'Admin' ? 'accent' : 'neutral'}>{member.role}</AdminBadge>
                      {member.suspended ? <AdminBadge tone="danger">Suspended</AdminBadge> : null}
                      {!member.emailVerified ? <AdminBadge tone="warning">Email unverified</AdminBadge> : null}
                      {member.twoFactorEnabled ? <AdminBadge tone="success">2FA on</AdminBadge> : null}
                      <span className="feat-muted">{member.lastActiveAt ? `Active ${formatDateTime(member.lastActiveAt)}` : 'Never active'}</span>
                    </div>
                  </div>
                </div>
                <div className="feat-row">
                  <button type="button" className="adm-button adm-button-ghost" disabled={busy === `reset-${member.id}`} onClick={() => void act(`reset-${member.id}`, async () => {
                    const r = await adminApi<{ temporaryPassword: string }>(`/users/${member.id}/reset-password`, { method: 'POST' });
                    return `Temporary password for ${member.name}: ${r.temporaryPassword} (share securely — they should change it after signing in).`;
                  })}>Reset password</button>
                  <button type="button" className="adm-button adm-button-ghost" disabled={busy === `suspend-${member.id}`} onClick={() => void act(`suspend-${member.id}`, async () => {
                    await adminApi(`/users/${member.id}`, { method: 'PATCH', body: JSON.stringify({ suspended: !member.suspended }) });
                    return `${member.name} ${member.suspended ? 'reactivated' : 'suspended'}`;
                  })}>{member.suspended ? 'Reactivate' : 'Suspend'}</button>
                  <button type="button" className="adm-button adm-button-ghost" onClick={() => {
                    if (openSessionsFor === member.id) { setOpenSessionsFor(''); return; }
                    setOpenSessionsFor(member.id);
                    void adminApi<{ items: { sid: string; userAgent: string; ip: string; lastSeenAt: string }[] }>(`/users/${member.id}/sessions`)
                      .then((r) => setMemberSessions((cur) => ({ ...cur, [member.id]: r.items })))
                      .catch(() => toast('Could not load sessions'));
                  }}>Sessions ({member.sessionCount})</button>
                  {!member.isOwner ? (
                    <button type="button" className="adm-button adm-button-ghost" disabled={busy === `owner-${member.id}`} onClick={() => void act(`owner-${member.id}`, async () => {
                      await adminApi(`/families/${familyId}/transfer-owner`, { method: 'POST', body: JSON.stringify({ userId: member.id }) });
                      return `${member.name} is now the family head`;
                    })}>Make head</button>
                  ) : null}
                </div>
                {openSessionsFor === member.id ? (
                  <div className="feat-stack">
                    {(memberSessions[member.id] ?? []).length ? (memberSessions[member.id] ?? []).map((session) => (
                      <div key={session.sid} className="feat-row" style={{ justifyContent: 'space-between', fontSize: 12.5 }}>
                        <span>{session.userAgent || 'Unknown device'} · {session.ip || '—'} · seen {formatDateTime(session.lastSeenAt)}</span>
                        <button type="button" className="adm-button adm-button-ghost" onClick={() => void act(`revoke-${session.sid}`, async () => {
                          await adminApi(`/users/${member.id}/sessions/${session.sid}`, { method: 'DELETE' });
                          setMemberSessions((cur) => ({ ...cur, [member.id]: (cur[member.id] ?? []).filter((item) => item.sid !== session.sid) }));
                          return 'Device signed out';
                        })}>Sign out device</button>
                      </div>
                    )) : <span className="feat-muted">No active device sessions recorded.</span>}
                  </div>
                ) : null}
                <div className="feat-row">
                  <input className="feat-input" style={{ flex: 1 }} placeholder="Add a support note…" value={noteDraft[member.id] ?? ''} onChange={(e) => setNoteDraft((cur) => ({ ...cur, [member.id]: e.target.value }))} maxLength={1000} />
                  <button type="button" className="adm-button adm-button-ghost" disabled={!noteDraft[member.id]?.trim() || busy === `note-${member.id}`} onClick={() => void act(`note-${member.id}`, async () => {
                    await adminApi(`/users/${member.id}/notes`, { method: 'POST', body: JSON.stringify({ note: noteDraft[member.id].trim() }) });
                    setNoteDraft((cur) => ({ ...cur, [member.id]: '' }));
                    return 'Support note saved';
                  })}>Save note</button>
                  <button type="button" className="adm-button adm-button-ghost" disabled={!noteDraft[member.id]?.trim()} onClick={() => void act(`note-task-${member.id}`, async () => {
                    await adminApi('/pipeline/tasks', { method: 'POST', body: JSON.stringify({ title: buildNoteTask(member, noteDraft[member.id].trim()), familyId }) });
                    return 'Saved as a follow-up task';
                  })}>Save as task</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <div className="feat-grid" style={{ marginTop: 20, alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Support notes</h2><p className="adm-panel-sub">Shared notes across the family’s members.</p></div></div>
          {summary.supportNotes.length ? (
            <div className="feat-stack">
              {summary.supportNotes.map((note) => (
                <div key={note.id} className="feat-version-box">
                  <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>{note.note}</p>
                  <small style={{ color: '#64748b' }}>{note.memberName} · by {note.by} · {formatDateTime(note.createdAt)}</small>
                </div>
              ))}
            </div>
          ) : <AdminEmpty title="No support notes yet" description="Notes you add on members appear here." />}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Activity timeline</h2><p className="adm-panel-sub">Memories, payments and admin actions.</p></div></div>
          {summary.activity.length ? (
            <div className="feat-stack">
              {summary.activity.map((entry, index) => (
                <div key={index} className="feat-row" style={{ gap: 10, alignItems: 'flex-start' }}>
                  <span className={`feat-chip ${entry.kind === 'payment' ? 'is-green' : entry.kind === 'admin' ? 'is-amber' : 'is-slate'}`}>{entry.kind}</span>
                  <span style={{ flex: 1, fontSize: 13.5 }}>{entry.text}<br /><small style={{ color: '#64748b' }}>{formatDateTime(entry.at)}</small></span>
                </div>
              ))}
            </div>
          ) : <AdminEmpty title="No recent activity" description="New memories, payments and admin changes will appear here." />}
        </section>
      </div>

      <div className="feat-grid" style={{ marginTop: 20, alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Payments & invoices</h2><p className="adm-panel-sub">{summary.subscription ? `${summary.subscription.plan} subscription · ${summary.subscription.status} · renews ${formatDate(summary.subscription.currentEnd)}` : 'No subscription attached'}</p></div></div>
          {summary.payments.length ? (
            <table className="feat-table">
              <thead><tr><th>Order</th><th>Kind</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {summary.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td><code style={{ fontSize: 11.5 }}>{payment.orderId}</code></td>
                    <td style={{ textTransform: 'capitalize' }}>{payment.kind}</td>
                    <td>{formatMoney(payment.amount, payment.currency)}</td>
                    <td><AdminBadge tone={payment.status === 'paid' ? 'success' : 'warning'}>{payment.status}</AdminBadge></td>
                    <td>{formatDate(payment.paidAt ?? payment.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <AdminEmpty title="No payments yet" description="Orders and invoices for this family will appear here." />}
          {summary.invoices.length ? (
            <table className="feat-table" style={{ marginTop: 12 }}>
              <thead><tr><th>Invoice</th><th>Type</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {summary.invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td><strong>{invoice.number}</strong></td>
                    <td style={{ textTransform: 'capitalize' }}>{invoice.kind}</td>
                    <td>{formatMoney(invoice.amount, invoice.currency)}</td>
                    <td>{invoice.status}</td>
                    <td>{formatDate(invoice.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Memory books</h2><p className="adm-panel-sub">Latest generated keepsakes.</p></div></div>
          {summary.books.length ? (
            <table className="feat-table">
              <thead><tr><th>Title</th><th>Status</th><th>Pages</th><th>Created</th></tr></thead>
              <tbody>
                {summary.books.map((book) => (
                  <tr key={book.id}>
                    <td><strong>{book.title}</strong></td>
                    <td><AdminBadge tone={book.status === 'ready' ? 'success' : book.status === 'failed' ? 'danger' : 'warning'}>{book.status}</AdminBadge></td>
                    <td>{book.pages}</td>
                    <td>{formatDate(book.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <AdminEmpty title="No memory books yet" description="Books created by this family appear here." />}
          {summary.dataRequests.length ? (
            <p className="feat-muted" style={{ marginTop: 12 }}>Compliance requests: {summary.dataRequests.map((request) => `${request.type} (${request.status})`).join(' · ')}</p>
          ) : null}
        </section>
      </div>
    </>
  );
}
