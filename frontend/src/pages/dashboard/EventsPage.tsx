import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, formatDate } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { EmptyState, Field, Modal, PageHeader, Spinner } from '../../dashboard/components';
import { VoicePlayer } from '../../dashboard/VoicePlayer';
import { CalendarIcon, CheckIcon, CopyIcon, LinkIcon, PlusIcon, TrashIcon, XIcon } from '../../dashboard/icons';

type Wall = {
  id: string;
  title: string;
  occasion: string;
  description: string;
  date: string;
  token: string;
  url: string;
  active: boolean;
  moderation: boolean;
  expiresAt: string | null;
  pendingCount: number;
  approvedCount: number;
  createdAt: string;
};

type Contribution = {
  id: string;
  kind: 'voice' | 'photo' | 'text';
  contributorName: string;
  body: string;
  photos: string[];
  audio: string;
  durationSec: number;
  transcript: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

const OCCASIONS = ['wedding', 'birthday', 'anniversary', 'reunion', 'baby shower', 'housewarming', 'celebration', 'other'];

export function EventsPage() {
  const { toast } = useDashboard();
  const [walls, setWalls] = useState<Wall[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [occasion, setOccasion] = useState('wedding');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [moderation, setModeration] = useState(true);
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const [selectedId, setSelectedId] = useState('');
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loadingContributions, setLoadingContributions] = useState(false);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [albumBusy, setAlbumBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const payload = await api<{ walls: Wall[] }>('/family/walls');
      setWalls(payload.walls);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load event walls');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = walls.find((wall) => wall.id === selectedId) ?? null;

  const loadContributions = useCallback(async (wallId: string) => {
    if (!wallId) return;
    setLoadingContributions(true);
    try {
      const payload = await api<{ contributions: Contribution[] }>(`/family/walls/${wallId}/contributions?status=all`);
      setContributions(payload.contributions);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load wall posts');
    } finally {
      setLoadingContributions(false);
    }
  }, [toast]);

  useEffect(() => {
    if (selectedId) void loadContributions(selectedId);
    else setContributions([]);
  }, [selectedId, loadContributions]);

  const openWall = async (wall: Wall) => {
    setSelectedId(wall.id);
    if (!qrMap[wall.id]) {
      try {
        const payload = await api<{ qr: string; url: string }>(`/family/walls/${wall.id}/qr`);
        setQrMap((current) => ({ ...current, [wall.id]: payload.qr }));
      } catch {
        // QR is optional on the card.
      }
    }
  };

  const createWall = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || creating) return;
    setCreating(true);
    setError('');
    try {
      const payload = await api<{ wall: Wall; url: string; qr: string }>('/family/walls', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          occasion,
          description: description.trim(),
          date,
          moderation,
          expiresInDays: expiresInDays ? Number(expiresInDays) : 0,
        }),
      });
      setWalls((current) => [payload.wall, ...current]);
      setQrMap((current) => ({ ...current, [payload.wall.id]: payload.qr }));
      setCreateOpen(false);
      setTitle('');
      setDescription('');
      setDate('');
      setSelectedId(payload.wall.id);
      toast('Event wall is live — share the QR with your guests');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create that event wall');
    } finally {
      setCreating(false);
    }
  };

  const copyText = async (value: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast(message);
    } catch {
      window.prompt('Copy this link', value);
    }
  };

  const patchWall = async (wall: Wall, changes: Partial<Pick<Wall, 'active' | 'moderation'>>) => {
    try {
      const payload = await api<{ wall: Wall }>(`/family/walls/${wall.id}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      });
      setWalls((current) => current.map((item) => (item.id === wall.id ? { ...item, ...payload.wall } : item)));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update that wall');
    }
  };

  const removeWall = async (wall: Wall) => {
    if (!window.confirm(`Delete "${wall.title}" and all of its guest posts?`)) return;
    try {
      await api(`/family/walls/${wall.id}`, { method: 'DELETE' });
      setWalls((current) => current.filter((item) => item.id !== wall.id));
      if (selectedId === wall.id) setSelectedId('');
      toast('Event wall deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that wall');
    }
  };

  const review = async (contribution: Contribution, action: 'approve' | 'reject') => {
    if (!selected) return;
    try {
      await api(`/family/walls/${selected.id}/contributions/${contribution.id}/${action}`, { method: 'POST' });
      setContributions((current) =>
        current.map((item) => (item.id === contribution.id ? { ...item, status: action === 'approve' ? 'approved' : 'rejected' } : item)),
      );
      setWalls((current) =>
        current.map((wall) => {
          if (wall.id !== selected.id) return wall;
          if (contribution.status === 'pending') {
            return {
              ...wall,
              pendingCount: Math.max(0, wall.pendingCount - 1),
              approvedCount: action === 'approve' ? wall.approvedCount + 1 : wall.approvedCount,
            };
          }
          return wall;
        }),
      );
      toast(action === 'approve' ? 'Post added to the wall' : 'Post hidden');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not review that post');
    }
  };

  const buildAlbum = async () => {
    if (!selected || albumBusy) return;
    setAlbumBusy(true);
    try {
      const payload = await api<{ albumId: string; photoCount: number }>(`/family/walls/${selected.id}/album`, { method: 'POST' });
      toast(`Album created with ${payload.photoCount} photos — find it in Photos`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not build an album');
    } finally {
      setAlbumBusy(false);
    }
  };

  const approvedCount = contributions.filter((item) => item.status === 'approved').length;
  const pendingCount = contributions.filter((item) => item.status === 'pending').length;

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="Occasions"
        title="Event walls"
        description="A QR code for the wedding, birthday or reunion. Guests scan it and add photos and voice wishes from their phone — no app and no account needed."
        actions={
          <button type="button" className="feat-btn feat-btn-primary" onClick={() => setCreateOpen(true)}>
            <PlusIcon size={16} /> New event wall
          </button>
        }
      />

      <div className="feat-studio">
        <div className="feat-stack">
          {loading ? (
            <Spinner label="Loading event walls…" />
          ) : walls.length ? (
            <div className="feat-grid">
              {walls.map((wall) => (
                <article
                  key={wall.id}
                  className={`feat-card feat-stack${selectedId === wall.id ? ' is-selected' : ''}`}
                  style={{ cursor: 'pointer', borderColor: selectedId === wall.id ? '#a5b4fc' : undefined }}
                  onClick={() => void openWall(wall)}
                >
                  <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                    <span className="feat-chip is-pink">{wall.occasion}</span>
                    <span className={`feat-chip ${wall.active ? 'is-green' : 'is-slate'}`}>{wall.active ? 'Live' : 'Closed'}</span>
                  </div>
                  <div>
                    <h3 style={{ marginBottom: 2 }}>{wall.title}</h3>
                    <p className="feat-muted" style={{ margin: 0 }}>
                      {wall.date ? formatDate(wall.date) : `Created ${formatDate(wall.createdAt)}`}
                    </p>
                  </div>
                  {wall.description ? <p style={{ margin: 0, fontSize: 13.5 }}>{wall.description}</p> : null}
                  <div className="feat-row">
                    <span className="feat-chip is-amber">{wall.pendingCount} waiting</span>
                    <span className="feat-chip is-green">{wall.approvedCount} on the wall</span>
                  </div>
                  <div className="feat-row">
                    <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={(event) => { event.stopPropagation(); void copyText(wall.url, 'Link copied'); }}>
                      <CopyIcon size={13} /> Copy link
                    </button>
                    <button type="button" className="feat-btn feat-btn-sm feat-btn-danger" onClick={(event) => { event.stopPropagation(); void removeWall(wall); }}>
                      <TrashIcon size={13} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<CalendarIcon size={26} />}
              title="No event walls yet"
              text="Create a wall for your next wedding, birthday or family reunion. Print the QR on the invitation or table cards."
              action={
                <button type="button" className="feat-btn feat-btn-primary" onClick={() => setCreateOpen(true)}>
                  <PlusIcon size={16} /> New event wall
                </button>
              }
            />
          )}
        </div>

        <aside className="feat-stack">
          {selected ? (
            <section className="feat-card feat-stack">
              <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <span className="feat-eyebrow">Wall QR & link</span>
                  <h2 style={{ marginBottom: 0 }}>{selected.title}</h2>
                </div>
                <LinkIcon size={18} />
              </div>
              {qrMap[selected.id] ? (
                <div className="feat-row" style={{ alignItems: 'flex-start' }}>
                  <img className="feat-qr" src={qrMap[selected.id]} alt={`QR code for ${selected.title}`} />
                  <div className="feat-stack" style={{ flex: 1, minWidth: 180 }}>
                    <p className="feat-muted" style={{ margin: 0 }}>Print this QR on table cards or the invitation. Guests scan it to post messages, photos and voice wishes — no app required.</p>
                    <div className="feat-link-box"><code>{selected.url}</code></div>
                    <div className="feat-row">
                      <button type="button" className="feat-btn feat-btn-sm" onClick={() => void copyText(selected.url, 'Wall link copied')}>
                        <CopyIcon size={13} /> Copy link
                      </button>
                      <a
                        className="feat-btn feat-btn-sm feat-btn-ghost"
                        href={`https://wa.me/?text=${encodeURIComponent(`${selected.title}: add your photos and voice wishes here — ${selected.url}`)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Share on WhatsApp
                      </a>
                      <a className="feat-btn feat-btn-sm feat-btn-ghost" href={selected.url} target="_blank" rel="noreferrer">Open wall</a>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="feat-row">
                <label className="feat-check">
                  <input type="checkbox" checked={selected.active} onChange={(event) => void patchWall(selected, { active: event.target.checked })} />
                  Wall is live
                </label>
                <label className="feat-check">
                  <input type="checkbox" checked={selected.moderation} onChange={(event) => void patchWall(selected, { moderation: event.target.checked })} />
                  Hold new posts for review
                </label>
              </div>

              <div className="feat-row">
                <button type="button" className="feat-btn feat-btn-sm" onClick={() => void buildAlbum()} disabled={albumBusy || !approvedCount}>
                  {albumBusy ? 'Building…' : `Build album from ${approvedCount} photos`}
                </button>
              </div>
            </section>
          ) : (
            <section className="feat-card">
              <h2>Wall posts</h2>
              <p className="feat-muted">Select an event wall to see its QR code, approve guest posts and build a shared album from the photos.</p>
            </section>
          )}

          {selected ? (
            <section className="feat-card feat-stack">
              <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0 }}>Guest posts</h3>
                <span className="feat-chip is-slate">{approvedCount} approved · {pendingCount} waiting</span>
              </div>
              {loadingContributions ? (
                <Spinner label="Loading wall posts…" />
              ) : contributions.length ? (
                <div className="feat-stack">
                  {contributions.map((item) => (
                    <article key={item.id} className="feat-version-box feat-stack">
                      <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                        <strong>{item.contributorName}</strong>
                        <span className={`feat-chip ${item.status === 'approved' ? 'is-green' : item.status === 'pending' ? 'is-amber' : 'is-slate'}`}>{item.status}</span>
                      </div>
                      {item.photos.length ? (
                        <div className="feat-photo-grid">
                          {item.photos.map((photo, index) => (
                            <div className="feat-photo-tile" key={`${photo}-${index}`}><img src={photo} alt="" loading="lazy" /></div>
                          ))}
                        </div>
                      ) : null}
                      {item.audio ? <VoicePlayer voice={{ audio: item.audio, transcript: item.transcript }} /> : null}
                      {item.body ? <p style={{ margin: 0, fontSize: 13.5, color: '#334155' }}>{item.body}</p> : null}
                      {item.status === 'pending' ? (
                        <div className="feat-row">
                          <button type="button" className="feat-btn feat-btn-sm feat-btn-primary" onClick={() => void review(item, 'approve')}>
                            <CheckIcon size={13} /> Approve
                          </button>
                          <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={() => void review(item, 'reject')}>
                            <XIcon size={13} /> Hide
                          </button>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="feat-muted">No posts yet. Share the QR or link — new posts appear here for approval.</p>
              )}
            </section>
          ) : null}
        </aside>
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New event wall"
        subtitle="Guests scan one QR to add photos and voice wishes without creating an account."
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="feat-btn feat-btn-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" form="wall-create-form" className="feat-btn feat-btn-primary" disabled={creating || !title.trim()}>
              {creating ? 'Creating…' : 'Create wall'}
            </button>
          </div>
        }
      >
        <form id="wall-create-form" className="dash-form" onSubmit={createWall}>
          <Field label="Event name">
            <input className="dash-input" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="e.g. Priya & Arjun’s Wedding" autoFocus />
          </Field>
          <div className="dash-form-row">
            <Field label="Occasion">
              <select className="dash-input" value={occasion} onChange={(event) => setOccasion(event.target.value)}>
                {OCCASIONS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
            <Field label="Event date" optional>
              <input className="dash-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </Field>
          </div>
          <Field label="Message for guests" optional>
            <textarea className="dash-textarea" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={600} placeholder="Leave us a memory or a wish!" />
          </Field>
          <div className="dash-form-row">
            <Field label="Close after (days)" hint="0 keeps it open indefinitely.">
              <input className="dash-input" type="number" min={0} max={3650} value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)} />
            </Field>
            <Field label="Moderation">
              <label className="feat-check" style={{ paddingTop: 10 }}>
                <input type="checkbox" checked={moderation} onChange={(event) => setModeration(event.target.checked)} />
                Hold new posts for review
              </label>
            </Field>
          </div>
          {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
        </form>
      </Modal>
    </div>
  );
}
