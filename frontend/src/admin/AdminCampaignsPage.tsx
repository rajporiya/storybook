import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminApi, formatDateTime, timeAgo } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader } from './components';
import { useAdmin } from './context';

type Campaign = {
  id: string;
  name: string;
  channel: 'email' | 'push' | 'both';
  templateKey: string;
  subject: string;
  body: string;
  actionLabel: string;
  actionUrl: string;
  audience: string;
  segmentId: string | null;
  status: string;
  scheduledAt: string | null;
  sentAt: string | null;
  stats: { targeted: number; sent: number; failed: number; opened: number; pushSent: number };
  lastError: string;
  createdAt: string;
};

type Template = { key: string; name: string; channel: string; subject: string; body: string };
type Audience = { key: string; label: string; description: string };
type SegmentItem = { id: string; name: string; lastCount: number };
type EmailLogItem = { id: string; to: string; subject: string; kind: string; status: string; error: string; campaignId: string | null; openedAt: string | null; openCount: number; createdAt: string };

const EMPTY_FORM = {
  id: '',
  name: '',
  channel: 'email' as 'email' | 'push' | 'both',
  templateKey: 'custom',
  subject: '',
  body: '',
  actionLabel: 'Open StoryBook',
  actionUrl: '',
  audience: 'all',
  segmentId: '',
};

export function AdminCampaignsPage() {
  const { toast } = useAdmin();
  const [loading, setLoading] = useState(true);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [audiences, setAudiences] = useState<Audience[]>([]);
  const [segments, setSegments] = useState<SegmentItem[]>([]);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [preview, setPreview] = useState<{ count: number; families: number; sample: { name: string; email: string; familyName: string; plan: string }[] } | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [scheduleAt, setScheduleAt] = useState('');
  const [log, setLog] = useState<EmailLogItem[]>([]);
  const [logCounts, setLogCounts] = useState<Record<string, number>>({});
  const [logStatus, setLogStatus] = useState('');
  const [logQuery, setLogQuery] = useState('');
  const [formError, setFormError] = useState('');

  const loadLog = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (logStatus) params.set('status', logStatus);
      if (logQuery.trim()) params.set('q', logQuery.trim());
      const payload = await adminApi<{ items: EmailLogItem[]; counts: Record<string, number> }>(`/email-log?${params.toString()}`);
      setLog(payload.items);
      setLogCounts(payload.counts ?? {});
    } catch {
      // Email log is non-critical.
    }
  }, [logStatus, logQuery]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [campaignPayload, templatePayload, segmentPayload] = await Promise.all([
        adminApi<{ items: Campaign[] }>('/campaigns'),
        adminApi<{ templates: Template[]; audiences: Audience[] }>('/campaigns/templates'),
        adminApi<{ items: SegmentItem[] }>('/segments'),
      ]);
      setCampaigns(campaignPayload.items);
      setTemplates(templatePayload.templates);
      setAudiences(templatePayload.audiences);
      setSegments(segmentPayload.items);
      await loadLog();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load campaigns');
    } finally {
      setLoading(false);
    }
  }, [loadLog, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadLog();
  }, [loadLog]);

  const setField = (key: keyof typeof EMPTY_FORM, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const applyTemplate = (key: string) => {
    const template = templates.find((item) => item.key === key);
    setForm((current) => ({
      ...current,
      templateKey: key,
      channel: template ? (template.channel as 'email' | 'push' | 'both') : current.channel,
      subject: template ? template.subject : current.subject,
      body: template ? template.body : current.body,
    }));
  };

  const editCampaign = (campaign: Campaign) => {
    setForm({
      id: campaign.id,
      name: campaign.name,
      channel: campaign.channel,
      templateKey: campaign.templateKey,
      subject: campaign.subject,
      body: campaign.body,
      actionLabel: campaign.actionLabel,
      actionUrl: campaign.actionUrl,
      audience: campaign.audience,
      segmentId: campaign.segmentId ?? '',
    });
    setPreview(null);
    setFormError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const runPreview = async () => {
    setPreviewBusy(true);
    try {
      const payload = await adminApi<{ count: number; families: number; sample: { name: string; email: string; familyName: string; plan: string }[] }>('/campaigns/preview', {
        method: 'POST',
        body: JSON.stringify({ audience: form.audience, segmentId: form.audience === 'segment' && form.segmentId ? form.segmentId : null }),
      });
      setPreview(payload);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not preview that audience');
    } finally {
      setPreviewBusy(false);
    }
  };

  const saveCampaign = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError('');
    try {
      const body = JSON.stringify({
        name: form.name.trim(),
        channel: form.channel,
        templateKey: form.templateKey,
        subject: form.subject.trim(),
        body: form.body.trim(),
        actionLabel: form.actionLabel.trim(),
        actionUrl: form.actionUrl.trim(),
        audience: form.audience,
        segmentId: form.audience === 'segment' && form.segmentId ? form.segmentId : null,
      });
      if (form.id) {
        await adminApi(`/campaigns/${form.id}`, { method: 'PATCH', body });
        toast('Campaign updated');
      } else {
        await adminApi('/campaigns', { method: 'POST', body });
        toast('Campaign saved as draft');
      }
      setForm({ ...EMPTY_FORM });
      setPreview(null);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save that campaign');
    } finally {
      setSaving(false);
    }
  };

  const action = async (id: string, key: string, fn: () => Promise<string | void>) => {
    if (busyId) return;
    setBusyId(`${id}-${key}`);
    try {
      const message = await fn();
      if (message) toast(message);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That action failed');
    } finally {
      setBusyId('');
    }
  };

  const resendLog = async (item: EmailLogItem) => {
    setBusyId(`log-${item.id}`);
    try {
      const payload = await adminApi<{ message: string }>(`/email-log/${item.id}/resend`, { method: 'POST' });
      toast(payload.message);
      await loadLog();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not resend that email');
    } finally {
      setBusyId('');
    }
  };

  if (loading && !campaigns.length) return <AdminLoading label="Loading campaign console…" />;

  const statusTone = (status: string): 'success' | 'warning' | 'danger' | 'neutral' | 'accent' =>
    status === 'sent' ? 'success' : status === 'scheduled' || status === 'sending' ? 'accent' : status === 'failed' ? 'danger' : status === 'cancelled' ? 'neutral' : 'warning';

  return (
    <>
      <AdminPageHeader
        eyebrow="Email, push & notification operations"
        title="Campaigns & delivery log"
        description="Template-based email and web-push campaigns with audience previews, test sends, scheduling, open tracking and a full delivery log with resend."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh</button>}
      />

      <div className="feat-grid" style={{ alignItems: 'start' }}>
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2 className="adm-panel-title">{form.id ? 'Edit campaign' : 'New campaign'}</h2>
              <p className="adm-panel-sub">Email uses your SMTP configuration; push uses the web-push VAPID keys. Both are logged.</p>
            </div>
            {form.id ? <button type="button" className="adm-button adm-button-ghost" onClick={() => setForm({ ...EMPTY_FORM })}>New / cancel edit</button> : null}
          </div>
          <form className="feat-stack" onSubmit={saveCampaign}>
            <div className="feat-inline-form">
              <label className="feat-label">Campaign name<input className="feat-input" value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="Festival offer — Diwali" required /></label>
              <label className="feat-label">Template
                <select className="feat-input" value={form.templateKey} onChange={(e) => applyTemplate(e.target.value)}>
                  {templates.map((template) => <option key={template.key} value={template.key}>{template.name}</option>)}
                </select>
              </label>
              <label className="feat-label">Channel
                <select className="feat-input" value={form.channel} onChange={(e) => setField('channel', e.target.value)}>
                  <option value="email">Email</option>
                  <option value="push">Web push</option>
                  <option value="both">Email + push</option>
                </select>
              </label>
            </div>
            <label className="feat-label">Subject line (email title){form.channel !== 'push' ? '' : ' — optional for push'}
              <input className="feat-input" value={form.subject} onChange={(e) => setField('subject', e.target.value)} placeholder="New in StoryBook: Voice Studio" maxLength={300} />
            </label>
            <label className="feat-label">Message body
              <textarea className="feat-textarea" rows={5} value={form.body} onChange={(e) => setField('body', e.target.value)} placeholder="Write a warm, short note. It appears in the email and in the push notification (truncated to 180 characters)." required />
            </label>
            <div className="feat-inline-form">
              <label className="feat-label">Button label<input className="feat-input" value={form.actionLabel} onChange={(e) => setField('actionLabel', e.target.value)} placeholder="Open StoryBook" /></label>
              <label className="feat-label">Button URL<input className="feat-input" value={form.actionUrl} onChange={(e) => setField('actionUrl', e.target.value)} placeholder="https://app.example.com/pricing" /></label>
            </div>
            <div className="feat-inline-form">
              <label className="feat-label">Audience
                <select className="feat-input" value={form.audience} onChange={(e) => { setField('audience', e.target.value); setPreview(null); }}>
                  {audiences.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                  <option value="segment">Saved segment…</option>
                </select>
              </label>
              {form.audience === 'segment' ? (
                <label className="feat-label">Saved segment
                  <select className="feat-input" value={form.segmentId} onChange={(e) => { setField('segmentId', e.target.value); setPreview(null); }}>
                    <option value="">Choose a segment…</option>
                    {segments.map((segment) => <option key={segment.id} value={segment.id}>{segment.name} ({segment.lastCount})</option>)}
                  </select>
                </label>
              ) : null}
              <button type="button" className="adm-button adm-button-ghost" onClick={() => void runPreview()} disabled={previewBusy}>{previewBusy ? 'Counting…' : 'Preview audience'}</button>
            </div>
            {preview ? (
              <div className="feat-version-box">
                <strong>{preview.count} recipient{preview.count === 1 ? '' : 's'} across {preview.families} famil{preview.families === 1 ? 'y' : 'ies'}</strong>
                <p className="feat-muted" style={{ margin: '4px 0 0' }}>{preview.sample.map((s) => `${s.name || s.email} (${s.familyName || 'no family'}, ${s.plan})`).join(' · ') || 'Nobody matches this audience yet.'}</p>
              </div>
            ) : null}
            {formError ? <p className="feat-error" role="alert">{formError}</p> : null}
            <div className="feat-row">
              <button type="submit" className="adm-button adm-button-primary" disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Save as draft'}</button>
              <span className="feat-muted">Send, test and schedule from the campaign list after saving.</span>
            </div>
          </form>
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><div><h2 className="adm-panel-title">Campaigns</h2><p className="adm-panel-sub">Drafts, scheduled sends and delivery stats (opens tracked with a pixel for email).</p></div><AdminBadge tone="accent">{campaigns.length}</AdminBadge></div>
          {campaigns.length ? (
            <div className="feat-stack">
              {campaigns.map((campaign) => {
                const sending = busyId.startsWith(`${campaign.id}-`);
                return (
                  <article key={campaign.id} className="feat-version-box feat-stack">
                    <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <strong>{campaign.name}</strong>
                        <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#64748b' }}>
                          {campaign.channel} · {campaign.audience}{campaign.scheduledAt ? ` · scheduled ${formatDateTime(campaign.scheduledAt)}` : ''}{campaign.sentAt ? ` · sent ${formatDateTime(campaign.sentAt)}` : ''} · {timeAgo(campaign.createdAt)}
                        </p>
                      </div>
                      <AdminBadge tone={statusTone(campaign.status)}>{campaign.status}</AdminBadge>
                    </div>
                    {campaign.subject ? <p style={{ margin: 0, fontSize: 13.5 }}><strong>{campaign.subject}</strong> — {campaign.body.slice(0, 160)}{campaign.body.length > 160 ? '…' : ''}</p> : <p style={{ margin: 0, fontSize: 13.5 }}>{campaign.body.slice(0, 160)}</p>}
                    <div className="feat-row">
                      <span className="feat-chip is-slate">targeted {campaign.stats.targeted}</span>
                      <span className="feat-chip is-green">sent {campaign.stats.sent}</span>
                      {campaign.stats.failed ? <span className="feat-chip is-pink">failed {campaign.stats.failed}</span> : null}
                      {campaign.stats.pushSent ? <span className="feat-chip is-green">push {campaign.stats.pushSent}</span> : null}
                      {campaign.stats.opened ? <span className="feat-chip is-amber">opened {campaign.stats.opened}</span> : null}
                    </div>
                    {campaign.lastError ? <p className="feat-error" style={{ margin: 0 }}>{campaign.lastError}</p> : null}
                    {!['sent', 'sending'].includes(campaign.status) ? (
                      <div className="feat-row">
                        <button type="button" className="adm-button adm-button-primary" disabled={sending} onClick={() => void action(campaign.id, 'send', async () => {
                          const r = await adminApi<{ message: string }>(`/campaigns/${campaign.id}/send`, { method: 'POST' });
                          return r.message;
                        })}>Send now</button>
                        <input className="feat-input" type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} style={{ maxWidth: 210 }} aria-label="Schedule time" />
                        <button type="button" className="adm-button adm-button-ghost" disabled={sending || !scheduleAt} onClick={() => void action(campaign.id, 'schedule', async () => {
                          const r = await adminApi<{ message: string }>(`/campaigns/${campaign.id}/schedule`, { method: 'POST', body: JSON.stringify({ scheduledAt: new Date(scheduleAt).toISOString() }) });
                          return r.message;
                        })}>Schedule</button>
                        <button type="button" className="adm-button adm-button-ghost" disabled={sending} onClick={() => void action(campaign.id, 'test', async () => {
                          if (!testEmail.trim()) throw new Error('Enter a test email address first');
                          const r = await adminApi<{ message: string }>(`/campaigns/${campaign.id}/test`, { method: 'POST', body: JSON.stringify({ email: testEmail.trim() }) });
                          return r.message;
                        })}>Send test</button>
                        <input className="feat-input" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="test@you.com" style={{ maxWidth: 170 }} aria-label="Test email" />
                        <button type="button" className="adm-button adm-button-ghost" onClick={() => editCampaign(campaign)}>Edit</button>
                        {campaign.status === 'scheduled' ? <button type="button" className="adm-button adm-button-ghost" disabled={sending} onClick={() => void action(campaign.id, 'cancel', async () => { await adminApi(`/campaigns/${campaign.id}/cancel`, { method: 'POST' }); return 'Campaign cancelled'; })}>Cancel schedule</button> : null}
                        <button type="button" className="adm-button adm-button-danger-solid" disabled={sending} onClick={() => void action(campaign.id, 'delete', async () => { await adminApi(`/campaigns/${campaign.id}`, { method: 'DELETE' }); return 'Campaign deleted'; })}>Delete</button>
                      </div>
                    ) : campaign.status === 'failed' ? (
                      <div className="feat-row"><button type="button" className="adm-button adm-button-primary" onClick={() => void action(campaign.id, 'retry', async () => { await adminApi(`/campaigns/${campaign.id}/retry`, { method: 'POST' }); return 'Campaign re-queued'; })}>Retry send</button></div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          ) : <AdminEmpty title="No campaigns yet" description="Use the form to create your first email or push campaign." />}
        </section>
      </div>

      <section className="adm-panel" style={{ marginTop: 20 }}>
        <div className="adm-panel-head">
          <div>
            <h2 className="adm-panel-title">Email delivery log</h2>
            <p className="adm-panel-sub">Every email the backend sends is recorded: {Object.entries(logCounts).map(([status, count]) => `${count} ${status}`).join(' · ') || 'nothing sent yet'}.</p>
          </div>
          <div className="feat-row">
            <select className="feat-input" value={logStatus} onChange={(e) => setLogStatus(e.target.value)} style={{ maxWidth: 140 }}>
              <option value="">All statuses</option><option value="sent">Sent</option><option value="failed">Failed</option><option value="skipped">Skipped</option>
            </select>
            <input className="feat-input" value={logQuery} onChange={(e) => setLogQuery(e.target.value)} placeholder="Search email or subject…" style={{ maxWidth: 220 }} />
          </div>
        </div>
        {log.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="feat-table">
              <thead><tr><th>Recipient</th><th>Subject</th><th>Kind</th><th>Status</th><th>Opened</th><th>When</th><th /></tr></thead>
              <tbody>
                {log.map((item) => (
                  <tr key={item.id}>
                    <td>{item.to}</td>
                    <td>{item.subject || '—'}{item.error ? <div style={{ color: '#be123c', fontSize: 12 }}>{item.error}</div> : null}</td>
                    <td><span className="feat-chip is-slate">{item.kind}</span></td>
                    <td><AdminBadge tone={item.status === 'sent' ? 'success' : item.status === 'failed' ? 'danger' : item.status === 'skipped' ? 'neutral' : 'warning'}>{item.status}</AdminBadge></td>
                    <td>{item.openedAt ? `${item.openCount}×` : '—'}</td>
                    <td>{formatDateTime(item.createdAt)}</td>
                    <td><button type="button" className="adm-button adm-button-ghost" disabled={busyId === `log-${item.id}`} onClick={() => void resendLog(item)}>Resend</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <AdminEmpty title="No emails logged yet" description="Invites, digests, campaigns, password resets and receipts all appear here once sent." />}
      </section>
    </>
  );
}
