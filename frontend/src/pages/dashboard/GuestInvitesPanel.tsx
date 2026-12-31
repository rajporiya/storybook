import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, formatDate } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { VoicePlayer } from '../../dashboard/VoicePlayer';
import { CheckIcon, CopyIcon, PlusIcon, TrashIcon, UsersIcon, XIcon } from '../../dashboard/icons';

type GuestInvite = {
  id: string;
  token: string;
  label: string;
  relationship: string;
  prompt: string;
  message: string;
  allowedKinds: ('voice' | 'photo' | 'text')[];
  expiresAt: string | null;
  maxUses: number;
  uses: number;
  revoked: boolean;
  createdAt: string;
  pendingCount: number;
  approvedCount: number;
  url: string;
};

type Contribution = {
  id: string;
  kind: 'voice' | 'photo' | 'text';
  contributorName: string;
  relationship: string;
  body: string;
  photos: string[];
  audio: string;
  durationSec: number;
  transcript: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

const KINDS: Array<{ key: 'voice' | 'photo' | 'text'; label: string }> = [
  { key: 'voice', label: 'Voice note' },
  { key: 'photo', label: 'Photos' },
  { key: 'text', label: 'Written memory' },
];

export function GuestInvitesPanel() {
  const { toast, dataVersion, refresh } = useDashboard();
  const [invites, setInvites] = useState<GuestInvite[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [relationship, setRelationship] = useState('');
  const [prompt, setPrompt] = useState('');
  const [message, setMessage] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [maxUses, setMaxUses] = useState('0');
  const [kinds, setKinds] = useState<('voice' | 'photo' | 'text')[]>(['voice', 'photo', 'text']);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const [invitePayload, contributionPayload] = await Promise.all([
        api<{ invites: GuestInvite[] }>('/family/guest-invites'),
        api<{ contributions: Contribution[] }>('/family/guest-invites/contributions?status=pending'),
      ]);
      setInvites(invitePayload.invites);
      setContributions(contributionPayload.contributions);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load guest links');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const toggleKind = (kind: 'voice' | 'photo' | 'text') => {
    setKinds((current) => (current.includes(kind) ? current.filter((item) => item !== kind) : [...current, kind]));
  };

  const createInvite = async (event: FormEvent) => {
    event.preventDefault();
    if (!kinds.length || creating) return;
    setCreating(true);
    setError('');
    try {
      const payload = await api<{ invite: GuestInvite; url: string; qr: string }>('/family/guest-invites', {
        method: 'POST',
        body: JSON.stringify({
          label: label.trim(),
          relationship: relationship.trim(),
          prompt: prompt.trim(),
          message: message.trim(),
          allowedKinds: kinds,
          expiresInDays: expiresInDays ? Number(expiresInDays) : 0,
          maxUses: maxUses ? Number(maxUses) : 0,
        }),
      });
      setInvites((current) => [payload.invite, ...current]);
      setQrMap((current) => ({ ...current, [payload.invite.id]: payload.qr }));
      setFormOpen(false);
      setLabel('');
      setRelationship('');
      setPrompt('');
      setMessage('');
      toast('Guest link ready — share it with a relative');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create that guest link');
    } finally {
      setCreating(false);
    }
  };

  const showQr = async (invite: GuestInvite) => {
    if (qrMap[invite.id]) {
      setQrMap((current) => {
        const next = { ...current };
        delete next[invite.id];
        return next;
      });
      return;
    }
    try {
      const payload = await api<{ qr: string }>(`/family/guest-invites/${invite.id}/qr`);
      setQrMap((current) => ({ ...current, [invite.id]: payload.qr }));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load that QR code');
    }
  };

  const revoke = async (invite: GuestInvite) => {
    if (!window.confirm(`Turn off the guest link for ${invite.label || 'this relative'}?`)) return;
    try {
      await api(`/family/guest-invites/${invite.id}`, { method: 'DELETE' });
      setInvites((current) => current.map((item) => (item.id === invite.id ? { ...item, revoked: true } : item)));
      toast('Guest link turned off');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not revoke that link');
    }
  };

  const removeInvite = async (invite: GuestInvite) => {
    if (!window.confirm('Delete this guest link from the list?')) return;
    try {
      await api(`/family/guest-invites/${invite.id}`, { method: 'DELETE' });
    } catch {
      // Revoking already succeeded; hiding it locally is fine.
    }
    setInvites((current) => current.filter((item) => item.id !== invite.id));
  };

  const copy = async (value: string, toastMessage: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast(toastMessage);
    } catch {
      window.prompt('Copy this link', value);
    }
  };

  const review = async (item: Contribution, action: 'approve' | 'reject') => {
    try {
      await api(`/family/guest-invites/contributions/${item.id}/${action}`, { method: 'POST' });
      setContributions((current) => current.filter((entry) => entry.id !== item.id));
      toast(action === 'approve' ? 'Added to the family library' : 'Contribution dismissed');
      if (action === 'approve') await refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not review that contribution');
    }
  };

  const deleteContribution = async (item: Contribution) => {
    if (!window.confirm('Delete this contribution permanently?')) return;
    try {
      await api(`/family/guest-invites/contributions/${item.id}`, { method: 'DELETE' });
      setContributions((current) => current.filter((entry) => entry.id !== item.id));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that contribution');
    }
  };

  return (
    <div className="feat-stack" style={{ marginTop: 26 }}>
      <div className="feat-row" style={{ justifyContent: 'space-between' }}>
        <div>
          <span className="feat-eyebrow"><UsersIcon size={14} /> Family who don’t have an account</span>
          <h2 className="feat-section-title">Guest contribution links</h2>
          <p className="feat-muted" style={{ margin: 0 }}>
            Send a private link (or its QR code) to grandparents and relatives. They can record a voice note, send photos or write a memory — no login needed. You approve everything before it joins the family library.
          </p>
        </div>
        <button type="button" className="feat-btn feat-btn-primary" onClick={() => setFormOpen((value) => !value)}>
          <PlusIcon size={16} /> {formOpen ? 'Close form' : 'Create guest link'}
        </button>
      </div>

      {formOpen ? (
        <form className="feat-card feat-stack" onSubmit={createInvite}>
          <div className="dash-form-row">
            <label className="feat-label">
              Who is this link for?
              <input className="feat-input" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="e.g. Dadi / Nana / Aunt Meera" maxLength={80} />
            </label>
            <label className="feat-label">
              How are they related?
              <input className="feat-input" value={relationship} onChange={(event) => setRelationship(event.target.value)} placeholder="e.g. Grandmother" maxLength={80} />
            </label>
          </div>
          <label className="feat-label">
            Ask them something specific (optional)
            <input className="feat-input" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="e.g. Tell us about the house you grew up in" maxLength={400} />
          </label>
          <label className="feat-label">
            Friendly note on the page (optional)
            <textarea className="feat-textarea" rows={2} value={message} onChange={(event) => setMessage(event.target.value)} maxLength={600} placeholder="We miss your stories — leave us one!" />
          </label>
          <div className="dash-form-row">
            <label className="feat-label">
              Link expires after (days)
              <input className="feat-input" type="number" min={0} max={365} value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)} />
            </label>
            <label className="feat-label">
              Maximum submissions (0 = no limit)
              <input className="feat-input" type="number" min={0} max={1000} value={maxUses} onChange={(event) => setMaxUses(event.target.value)} />
            </label>
          </div>
          <div>
            <span className="feat-label" style={{ marginBottom: 8 }}>What can they send?</span>
            <div className="feat-check-list">
              {KINDS.map((kind) => (
                <label className="feat-check" key={kind.key}>
                  <input type="checkbox" checked={kinds.includes(kind.key)} onChange={() => toggleKind(kind.key)} />
                  {kind.label}
                </label>
              ))}
            </div>
          </div>
          {error ? <p className="feat-error" role="alert">{error}</p> : null}
          <div className="feat-row">
            <button type="submit" className="feat-btn feat-btn-primary" disabled={creating || !kinds.length}>
              {creating ? 'Creating…' : 'Create guest link'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="feat-grid">
        <section className="feat-card feat-stack">
          <div className="feat-row" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>Guest links</h3>
            <span className="feat-chip is-slate">{invites.length}</span>
          </div>
          {loading ? (
            <p className="feat-muted">Loading guest links…</p>
          ) : invites.length ? (
            invites.map((invite) => (
              <article key={invite.id} className={`feat-version-box feat-stack${invite.revoked ? ' is-off' : ''}`} style={{ opacity: invite.revoked ? 0.55 : 1 }}>
                <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <strong>{invite.label || 'Guest link'}</strong>
                    {invite.relationship ? <span className="feat-muted"> · {invite.relationship}</span> : null}
                    <p className="feat-muted" style={{ margin: '2px 0 0' }}>
                      Created {formatDate(invite.createdAt)} · {invite.uses} used{invite.maxUses ? ` of ${invite.maxUses}` : ''}
                      {invite.expiresAt ? ` · expires ${formatDate(invite.expiresAt)}` : ''}
                    </p>
                  </div>
                  <span className={`feat-chip ${invite.revoked ? 'is-slate' : 'is-green'}`}>{invite.revoked ? 'Off' : 'Active'}</span>
                </div>
                {invite.prompt ? <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>“{invite.prompt}”</p> : null}
                <div className="feat-link-box">
                  <code>{invite.url}</code>
                </div>
                {qrMap[invite.id] ? <img className="feat-qr feat-qr-sm" src={qrMap[invite.id]} alt="Guest link QR code" /> : null}
                <div className="feat-row">
                  <button type="button" className="feat-btn feat-btn-sm" onClick={() => void copy(invite.url, 'Guest link copied')}>
                    <CopyIcon size={13} /> Copy
                  </button>
                  <a
                    className="feat-btn feat-btn-sm feat-btn-ghost"
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `${invite.label ? `${invite.label}, ` : ''}${invite.prompt || `we would love to hear your story for the ${invite.label ? 'family' : 'family'} archive`} — you can reply right here: ${invite.url}`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Share on WhatsApp
                  </a>
                  <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={() => void showQr(invite)}>
                    {qrMap[invite.id] ? 'Hide QR' : 'Show QR'}
                  </button>
                  {!invite.revoked ? (
                    <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={() => void revoke(invite)}>
                      Turn off
                    </button>
                  ) : (
                    <button type="button" className="feat-btn feat-btn-sm feat-btn-danger" onClick={() => void removeInvite(invite)}>
                      <TrashIcon size={13} /> Remove
                    </button>
                  )}
                  {invite.pendingCount ? <span className="feat-chip is-amber">{invite.pendingCount} waiting</span> : null}
                </div>
              </article>
            ))
          ) : (
            <p className="feat-muted">No guest links yet. Create one above for a relative who doesn’t use apps much — they just tap, talk and send.</p>
          )}
        </section>

        <section className="feat-card feat-stack">
          <div className="feat-row" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>Waiting for your review</h3>
            <span className="feat-chip is-amber">{contributions.length} pending</span>
          </div>
          {loading ? (
            <p className="feat-muted">Loading contributions…</p>
          ) : contributions.length ? (
            contributions.map((item) => (
              <article key={item.id} className="feat-version-box feat-stack">
                <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <strong>{item.contributorName}</strong>
                    {item.relationship ? <span className="feat-muted"> · {item.relationship}</span> : null}
                    <p className="feat-muted" style={{ margin: '2px 0 0' }}>{formatDate(item.createdAt)} · {item.kind}</p>
                  </div>
                  <span className="feat-chip is-amber">Pending</span>
                </div>
                {item.photos.length ? (
                  <div className="feat-photo-grid">
                    {item.photos.map((photo, index) => (
                      <div className="feat-photo-tile" key={`${photo}-${index}`}><img src={photo} alt="" loading="lazy" /></div>
                    ))}
                  </div>
                ) : null}
                {item.audio ? <VoicePlayer voice={{ audio: item.audio, transcript: item.transcript }} showTranscriptByDefault={false} /> : null}
                {item.body ? <p style={{ margin: 0, fontSize: 13.5, color: '#334155', whiteSpace: 'pre-wrap' }}>{item.body}</p> : null}
                <div className="feat-row">
                  <button type="button" className="feat-btn feat-btn-sm feat-btn-primary" onClick={() => void review(item, 'approve')}>
                    <CheckIcon size={13} /> Approve &amp; add to family
                  </button>
                  <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={() => void review(item, 'reject')}>
                    <XIcon size={13} /> Dismiss
                  </button>
                  <button type="button" className="feat-btn feat-btn-sm feat-btn-danger" onClick={() => void deleteContribution(item)}>
                    <TrashIcon size={13} />
                  </button>
                </div>
              </article>
            ))
          ) : (
            <p className="feat-muted">Nothing waiting. When someone uses a guest link, their voice note, photo or memory shows up here for approval.</p>
          )}
        </section>
      </div>
    </div>
  );
}
