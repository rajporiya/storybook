import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminApi, formatDateTime } from './adminApi';
import { AdminBadge, AdminEmpty, AdminLoading, AdminPageHeader } from './components';
import { useAdmin } from './context';

type Report = {
  id: string;
  targetType: string;
  targetId: string;
  targetTitle: string;
  targetStatus: string;
  reason: string;
  details: string;
  reporterName: string;
  status: string;
  resolution: string;
  createdAt: string;
  familyId?: string | null;
};

type Story = {
  id: string;
  title: string;
  body: string;
  category: string;
  authorName: string;
  status: 'pending' | 'approved' | 'rejected';
  moderationNote: string;
  heartsCount: number;
  views: number;
  createdAt: string;
};

type Contribution = {
  id: string;
  familyName: string;
  kind: string;
  contributorName: string;
  body: string;
  transcript: string;
  audio: string;
  photos: string[];
  status: string;
  wall: string | null;
  createdAt: string;
};

type Appeal = { id: string; name: string; email: string; targetType: string; targetId: string; message: string; status: string; createdAt: string };
type Overview = {
  appeals: Appeal[];
  resolvedAppeals: { id: string; email: string; status: string; resolution: string; resolvedAt: string }[];
  policy: { maxPhotosPerSubmission: number; maxAudioSeconds: number; blockLinks: boolean; requireApproval: boolean; blockedTerms: string[] };
  moderatorStats: { adminEmail: string; actions: number; lastAt: string }[];
};

type Tab = 'reports' | 'stories' | 'contributions' | 'appeals';

export function AdminModerationPage() {
  const { toast } = useAdmin();
  const [tab, setTab] = useState<Tab>('reports');
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<Report[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [policyBusy, setPolicyBusy] = useState(false);
  const [policy, setPolicy] = useState({ maxPhotosPerSubmission: '6', maxAudioSeconds: '180', blockLinks: true, requireApproval: true, blockedTerms: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reportPayload, storyPayload, contributionPayload, overviewPayload] = await Promise.all([
        adminApi<{ items: Report[] }>('/reports?status=open'),
        adminApi<{ items: Story[] }>('/stories'),
        adminApi<{ items: Contribution[] }>('/moderation/contributions?status=pending'),
        adminApi<Overview>('/moderation/overview'),
      ]);
      setReports(reportPayload.items);
      setStories(storyPayload.items);
      setContributions(contributionPayload.items);
      setOverview(overviewPayload);
      setPolicy({
        maxPhotosPerSubmission: String(overviewPayload.policy.maxPhotosPerSubmission),
        maxAudioSeconds: String(overviewPayload.policy.maxAudioSeconds),
        blockLinks: overviewPayload.policy.blockLinks,
        requireApproval: overviewPayload.policy.requireApproval,
        blockedTerms: overviewPayload.policy.blockedTerms.join(', '),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load moderation data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reportAction = async (report: Report, action: 'warn' | 'suspend_owner' | 'resolve' | 'dismiss', message?: string) => {
    if ((action === 'suspend_owner' || action === 'resolve') && !window.confirm(action === 'suspend_owner' ? 'Suspend the family owner’s account? They lose access immediately.' : 'Resolve this report and take down the target content?')) return;
    try {
      const payload = await adminApi<{ message: string }>(`/moderation/reports/${report.id}/action`, { method: 'POST', body: JSON.stringify({ action, message }) });
      toast(payload.message);
      setReports((current) => current.filter((item) => item.id !== report.id));
      if (action === 'warn') return;
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not apply that moderation action');
    }
  };

  const warnReport = (report: Report) => {
    const message = window.prompt('Warning message sent to the family (in-app + email):', 'A moderator reviewed a report about content in your family library. Please make sure everything you share follows our community guidelines.');
    if (!message) return;
    void reportAction(report, 'warn', message);
  };

  const setStoryStatus = async (story: Story, status: 'approved' | 'rejected') => {
    try {
      await adminApi(`/stories/${story.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, moderationNote: status === 'rejected' ? 'Rejected by moderator' : '' }),
      });
      setStories((current) => current.map((item) => (item.id === story.id ? { ...item, status } : item)));
      toast(`Story ${status}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update that story');
    }
  };

  const deleteStory = async (story: Story) => {
    if (!window.confirm(`Delete the public story "${story.title}"?`)) return;
    try {
      await adminApi(`/stories/${story.id}`, { method: 'DELETE' });
      setStories((current) => current.filter((item) => item.id !== story.id));
      toast('Story deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that story');
    }
  };

  const resolveAppeal = async (appeal: Appeal, status: 'accepted' | 'rejected') => {
    const resolution = window.prompt(status === 'accepted' ? 'Resolution note (optional)' : 'Reason for rejecting the appeal:', status === 'accepted' ? 'Approved on appeal' : 'Reviewed — original decision stands');
    if (resolution === null) return;
    try {
      await adminApi(`/appeals/${appeal.id}`, { method: 'PATCH', body: JSON.stringify({ status, resolution }) });
      toast(status === 'accepted' ? 'Appeal accepted' : 'Appeal rejected');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update that appeal');
    }
  };

  const savePolicy = async (event: FormEvent) => {
    event.preventDefault();
    if (policyBusy) return;
    setPolicyBusy(true);
    try {
      await adminApi('/moderation/policy', {
        method: 'PUT',
        body: JSON.stringify({
          maxPhotosPerSubmission: Number(policy.maxPhotosPerSubmission) || 6,
          maxAudioSeconds: Number(policy.maxAudioSeconds) || 180,
          blockLinks: policy.blockLinks,
          requireApproval: policy.requireApproval,
          blockedTerms: policy.blockedTerms.split(',').map((term) => term.trim()).filter(Boolean),
        }),
      });
      toast('Guest link & wall policy saved');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save the policy');
    } finally {
      setPolicyBusy(false);
    }
  };

  const pendingStories = stories.filter((story) => story.status === 'pending').length;
  const approvedStories = stories.filter((story) => story.status === 'approved').length;

  return (
    <>
      <AdminPageHeader
        eyebrow="Trust & safety"
        title="Moderation"
        description="Reports, public stories, guest contributions, appeals, AI/keyword policy rules and moderator activity — with one-click take-down, warnings and owner suspension."
        actions={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Refresh queue</button>}
      />

      <div className="feat-tabs" style={{ marginBottom: 18 }} role="tablist" aria-label="Moderation sections">
        <button type="button" role="tab" aria-selected={tab === 'reports'} className={tab === 'reports' ? 'is-active' : ''} onClick={() => setTab('reports')}>Open reports ({reports.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'stories'} className={tab === 'stories' ? 'is-active' : ''} onClick={() => setTab('stories')}>Public stories ({pendingStories} pending · {approvedStories} live)</button>
        <button type="button" role="tab" aria-selected={tab === 'contributions'} className={tab === 'contributions' ? 'is-active' : ''} onClick={() => setTab('contributions')}>Guest contributions ({contributions.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'appeals'} className={tab === 'appeals' ? 'is-active' : ''} onClick={() => setTab('appeals')}>Appeals ({overview?.appeals.length ?? 0})</button>
      </div>

      {loading ? (
        <AdminLoading label="Loading moderation queue…" />
      ) : error ? (
        <div className="adm-panel"><AdminEmpty title="Could not load moderation data" description={error} action={<button type="button" className="adm-button adm-button-primary" onClick={() => void load()}>Try again</button>} /></div>
      ) : tab === 'reports' ? (
        <section className="adm-panel">
          {reports.length ? (
            <div className="feat-stack">
              {reports.map((report) => (
                <article key={report.id} className="feat-version-box feat-stack">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <div className="feat-row">
                      <AdminBadge tone="warning">Open</AdminBadge>
                      <AdminBadge tone="neutral">{report.targetType}</AdminBadge>
                      <strong>{report.targetTitle || report.targetId}</strong>
                    </div>
                    <small style={{ color: '#64748b' }}>{formatDateTime(report.createdAt)}</small>
                  </div>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>
                    <strong>Reason:</strong> {report.reason}
                    {report.details ? <> · {report.details}</> : null}
                    {report.reporterName ? <> · Reported by {report.reporterName}</> : null}
                  </p>
                  <div className="feat-row">
                    <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void reportAction(report, 'resolve')}>Take down &amp; resolve</button>
                    <button type="button" className="adm-button adm-button-ghost" onClick={() => warnReport(report)}>Warn family</button>
                    <button type="button" className="adm-button adm-button-ghost" onClick={() => void reportAction(report, 'suspend_owner')}>Suspend owner</button>
                    <button type="button" className="adm-button adm-button-ghost" onClick={() => void reportAction(report, 'dismiss')}>Dismiss</button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <AdminEmpty title="No open reports" description="Reported stories, walls and shared books will show up here." />
          )}
        </section>
      ) : tab === 'stories' ? (
        <section className="adm-panel">
          {stories.length ? (
            <div className="feat-grid">
              {stories.map((story) => (
                <article key={story.id} className="feat-version-box feat-stack">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <strong>{story.title}</strong>
                    <AdminBadge tone={story.status === 'approved' ? 'success' : story.status === 'rejected' ? 'danger' : 'warning'}>{story.status}</AdminBadge>
                  </div>
                  <p style={{ margin: 0, color: '#64748b', fontSize: 12.5 }}>
                    {story.authorName} · {story.category} · {story.heartsCount} hearts · {story.views} views · {formatDateTime(story.createdAt)}
                  </p>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#334155', lineHeight: 1.6 }}>{story.body.slice(0, 520)}{story.body.length > 520 ? '…' : ''}</p>
                  {story.moderationNote ? <p style={{ margin: 0, color: '#be123c', fontSize: 12.5 }}>Note: {story.moderationNote}</p> : null}
                  <div className="feat-row">
                    {story.status !== 'approved' ? <button type="button" className="adm-button adm-button-primary" onClick={() => void setStoryStatus(story, 'approved')}>Approve &amp; publish</button> : null}
                    {story.status !== 'rejected' ? <button type="button" className="adm-button adm-button-ghost" onClick={() => void setStoryStatus(story, 'rejected')}>Reject</button> : null}
                    <button type="button" className="adm-button adm-button-danger-solid" onClick={() => void deleteStory(story)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <AdminEmpty title="No public stories yet" description="When a family publishes a memory to Our Stories it appears here for moderation." />
          )}
        </section>
      ) : tab === 'contributions' ? (
        <section className="adm-panel">
          {contributions.length ? (
            <div className="feat-stack">
              {contributions.map((item) => (
                <article key={item.id} className="feat-version-box feat-stack">
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <div className="feat-row">
                      <AdminBadge tone="warning">{item.kind === 'voice' ? 'Voice note' : item.kind === 'photo' ? 'Photos' : 'Memory'}</AdminBadge>
                      <strong>{item.contributorName}</strong>
                      <span style={{ color: '#64748b', fontSize: 12.5 }}>→ {item.familyName}</span>
                    </div>
                    <small style={{ color: '#64748b' }}>{formatDateTime(item.createdAt)}</small>
                  </div>
                  {item.body ? <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>{item.body}</p> : null}
                  {item.transcript ? <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>Transcript: {item.transcript.slice(0, 260)}</p> : null}
                  {item.photos.length ? (
                    <div className="feat-photo-grid">
                      {item.photos.slice(0, 6).map((photo, index) => (
                        <div className="feat-photo-tile" key={index}><img src={photo} alt="" loading="lazy" /></div>
                      ))}
                    </div>
                  ) : null}
                  {item.audio ? <audio controls preload="none" src={item.audio} style={{ width: '100%' }} /> : null}
                  <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>The family approves or dismisses guest contributions from their Invite page — this queue is for platform oversight.</p>
                </article>
              ))}
            </div>
          ) : (
            <AdminEmpty title="No pending guest contributions" description="Guest posts waiting for family approval across the platform will appear here." />
          )}
        </section>
      ) : (
        <div className="feat-grid" style={{ alignItems: 'start' }}>
          <section className="adm-panel">
            <div className="adm-panel-head"><div><h2 className="adm-panel-title">Open appeals</h2><p className="adm-panel-sub">Submitted via <code>POST /api/public/appeals</code>. Accepting a story appeal republishes the story.</p></div><AdminBadge tone={overview?.appeals.length ? 'warning' : 'success'}>{overview?.appeals.length ?? 0}</AdminBadge></div>
            {overview?.appeals.length ? (
              <div className="feat-stack">
                {overview.appeals.map((appeal) => (
                  <article key={appeal.id} className="feat-version-box feat-stack">
                    <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                      <strong>{appeal.name || appeal.email}</strong>
                      <small style={{ color: '#64748b' }}>{formatDateTime(appeal.createdAt)}</small>
                    </div>
                    <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>{appeal.message}</p>
                    <small style={{ color: '#64748b' }}>{appeal.email} · {appeal.targetType}{appeal.targetId ? ` · ${appeal.targetId}` : ''}</small>
                    <div className="feat-row">
                      <button type="button" className="adm-button adm-button-primary" onClick={() => void resolveAppeal(appeal, 'accepted')}>Accept</button>
                      <button type="button" className="adm-button adm-button-ghost" onClick={() => void resolveAppeal(appeal, 'rejected')}>Reject</button>
                    </div>
                  </article>
                ))}
              </div>
            ) : <AdminEmpty title="No open appeals" description="Appeals from families and readers appear here." />}
            {overview?.resolvedAppeals.length ? (
              <table className="feat-table" style={{ marginTop: 14 }}>
                <thead><tr><th>Email</th><th>Decision</th><th>Note</th><th>When</th></tr></thead>
                <tbody>
                  {overview.resolvedAppeals.slice(0, 8).map((appeal) => (
                    <tr key={appeal.id}><td>{appeal.email}</td><td>{appeal.status}</td><td>{appeal.resolution || '—'}</td><td>{formatDateTime(appeal.resolvedAt)}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </section>

          <section className="adm-panel">
            <div className="adm-panel-head"><div><h2 className="adm-panel-title">Guest link &amp; event wall policy</h2><p className="adm-panel-sub">Enforced on every public submission, alongside AI image/text moderation when an OpenAI key is configured.</p></div></div>
            <form className="feat-stack" onSubmit={savePolicy}>
              <div className="feat-inline-form">
                <label className="feat-label">Max photos per submission<input className="feat-input" type="number" min={1} max={12} value={policy.maxPhotosPerSubmission} onChange={(event) => setPolicy((current) => ({ ...current, maxPhotosPerSubmission: event.target.value }))} /></label>
                <label className="feat-label">Max audio seconds<input className="feat-input" type="number" min={15} max={600} value={policy.maxAudioSeconds} onChange={(event) => setPolicy((current) => ({ ...current, maxAudioSeconds: event.target.value }))} /></label>
              </div>
              <label className="feat-label">Blocked terms (comma separated)<textarea className="feat-textarea" rows={2} value={policy.blockedTerms} onChange={(event) => setPolicy((current) => ({ ...current, blockedTerms: event.target.value }))} placeholder="scam, phone number, abusive phrase…" /></label>
              <div className="feat-row">
                <label className="feat-check"><input type="checkbox" checked={policy.blockLinks} onChange={(event) => setPolicy((current) => ({ ...current, blockLinks: event.target.checked }))} /> Block links in guest posts</label>
                <label className="feat-check"><input type="checkbox" checked={policy.requireApproval} onChange={(event) => setPolicy((current) => ({ ...current, requireApproval: event.target.checked }))} /> Hold wall posts for approval</label>
              </div>
              <div className="feat-row" style={{ justifyContent: 'flex-end' }}>
                <button type="submit" className="adm-button adm-button-primary" disabled={policyBusy}>{policyBusy ? 'Saving…' : 'Save policy'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      <section className="adm-panel" style={{ marginTop: 20 }}>
        <div className="adm-panel-head"><div><h2 className="adm-panel-title">Moderator activity (last 30 days)</h2><p className="adm-panel-sub">Derived from the audit log for report, story, appeal and moderation actions.</p></div></div>
        {overview?.moderatorStats.length ? (
          <div className="feat-row">
            {overview.moderatorStats.map((row) => (
              <span key={row.adminEmail} className="feat-chip is-slate">{row.adminEmail}: {row.actions} action{row.actions === 1 ? '' : 's'} · last {formatDateTime(row.lastAt)}</span>
            ))}
          </div>
        ) : <AdminEmpty title="No moderator actions yet" description="Moderation decisions will be summarised here." />}
      </section>
    </>
  );
}
