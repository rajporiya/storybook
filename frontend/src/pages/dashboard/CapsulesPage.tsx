import { useEffect, useState, type FormEvent } from 'react';
import { api, countdown, formatDate, type Capsule } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { EmptyState, Field, Modal, PageHeader, PhotoPicker, Spinner } from '../../dashboard/components';
import { CalendarIcon, CapsuleIcon, LockIcon, PlusIcon, TrashIcon, UnlockIcon } from '../../dashboard/icons';

function tomorrow() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function CapsulesPage() {
  const { toast, dataVersion } = useDashboard();
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [letter, setLetter] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [openAt, setOpenAt] = useState(tomorrow());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState<Capsule | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    setLoading(true);
    api<{ capsules: Capsule[] }>('/family/capsules')
      .then((payload) => setCapsules(payload.capsules))
      .catch((err) => toast(err instanceof Error ? err.message : 'Could not load capsules'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion]);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Give the capsule a name');
      return;
    }
    if (!openAt) {
      setError('Choose the day it opens');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload = await api<{ capsule: Capsule }>('/family/capsules', {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), letter, photos, openAt }),
      });
      setCapsules((current) => [...current, payload.capsule].sort((a, b) => new Date(a.openAt).getTime() - new Date(b.openAt).getTime()));
      setCreateOpen(false);
      setTitle('');
      setLetter('');
      setPhotos([]);
      setOpenAt(tomorrow());
      toast('Capsule sealed. It will open on its day.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not seal that capsule');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (capsule: Capsule) => {
    if (!window.confirm(`Delete “${capsule.title}”?`)) return;
    try {
      await api(`/family/capsules/${capsule.id}`, { method: 'DELETE' });
      setCapsules((current) => current.filter((entry) => entry.id !== capsule.id));
      setViewing(null);
      toast('Capsule deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that capsule');
    }
  };

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="My Family"
        title="Capsules"
        description="Write something today that someone will open years from now. Once sealed, it stays closed until the date you choose, even for you."
        actions={
          <button type="button" className="dash-button dash-button-primary" onClick={() => setCreateOpen(true)}>
            <PlusIcon size={17} />
            Seal a capsule
          </button>
        }
      />

      {loading ? (
        <Spinner label="Checking the seals…" />
      ) : capsules.length ? (
        <div className="capsule-grid">
          {capsules.map((capsule) => (
            <button type="button" key={capsule.id} className={`capsule-card${capsule.locked ? ' is-locked' : ' is-open'}`} onClick={() => setViewing(capsule)}>
              <span className="capsule-cover">
                {capsule.cover ? <img src={capsule.cover} alt="" loading="lazy" /> : <span className="capsule-cover-pattern" />}
                <span className="capsule-seal">{capsule.locked ? <LockIcon size={20} /> : <UnlockIcon size={20} />}</span>
              </span>
              <span className="capsule-body">
                <span className={`capsule-status${capsule.locked ? '' : ' is-open'}`}>
                  {capsule.locked ? <LockIcon size={13} /> : <UnlockIcon size={13} />}
                  {capsule.locked ? 'Sealed' : 'Ready to open'}
                </span>
                <strong>{capsule.title}</strong>
                <span className="capsule-count">{countdown(capsule.openAt)}</span>
                <span className="capsule-date"><CalendarIcon size={14} /> Opens {formatDate(capsule.openAt)}</span>
                <span className="capsule-photos">{capsule.photoCount} {capsule.photoCount === 1 ? 'photo' : 'photos'} inside</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<CapsuleIcon size={26} />}
          title="Write to the future"
          text="A letter for a child’s eighteenth birthday. A voice note for an anniversary. Seal it with photos and a date, and Ancestorii keeps it closed until then."
          action={
            <button type="button" className="dash-button dash-button-primary" onClick={() => setCreateOpen(true)}>
              <PlusIcon size={17} />
              Seal the first capsule
            </button>
          }
        />
      )}

      <div className="capsule-note">
        <span className="capsule-note-icon"><LockIcon size={18} /></span>
        <p><strong>A sealed capsule cannot be opened or deleted early.</strong> The seal is there to keep a surprise, not to guard a secret.</p>
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Seal a capsule"
        subtitle="A letter, some photos, and the day it opens."
        wide
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" form="capsule-form" className="dash-button dash-button-primary" disabled={busy}>
              {busy ? 'Sealing…' : 'Seal it'}
            </button>
          </div>
        }
      >
        <form id="capsule-form" className="dash-form" onSubmit={create}>
          <Field label="What is this capsule called?">
            <input className="dash-input" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="e.g. For your eighteenth birthday" autoFocus />
          </Field>
          <Field label="Your letter" hint="Write it the way you would say it out loud.">
            <textarea className="dash-textarea" rows={7} value={letter} onChange={(event) => setLetter(event.target.value)} maxLength={8000} placeholder="Dear…" />
          </Field>
          <Field label="Photos" optional>
            <PhotoPicker photos={photos} onChange={setPhotos} label="Add photos to the capsule" />
          </Field>
          <Field label="The day it opens" hint="Until this day, nobody in the family can read it, including you.">
            <input className="dash-input" type="date" min={tomorrow()} value={openAt} onChange={(event) => setOpenAt(event.target.value)} />
          </Field>
          {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.title ?? 'Capsule'}
        subtitle={viewing ? (viewing.locked ? 'Still sealed' : `Opened ${formatDate(viewing.openAt)}`) : ''}
        wide
        footer={
          viewing ? (
            <div className="dash-modal-actions dash-modal-actions-between">
              {viewing.locked ? (
                <span className="dash-muted">Sealed until {formatDate(viewing.openAt)}</span>
              ) : (
                <button type="button" className="dash-button dash-button-danger-ghost" onClick={() => void remove(viewing)}>
                  <TrashIcon size={16} /> Delete capsule
                </button>
              )}
              <button type="button" className="dash-button dash-button-ghost" onClick={() => setViewing(null)}>Close</button>
            </div>
          ) : null
        }
      >
        {viewing ? (
          viewing.locked ? (
            <div className="capsule-locked-view">
              <span className="capsule-locked-icon"><LockIcon size={30} /></span>
              <h3>Sealed for {countdown(viewing.openAt)}</h3>
              <p>This capsule opens for the whole family on {formatDate(viewing.openAt)}. Nobody can read it before then, including the person who sealed it.</p>
              <span className="capsule-locked-date"><CalendarIcon size={15} /> {formatDate(viewing.openAt)}</span>
            </div>
          ) : (
            <div className="capsule-open-view">
              <div className="capsule-letter">
                {viewing.letter ? viewing.letter.split('\n').map((paragraph, index) => <p key={index}>{paragraph}</p>) : <p className="dash-muted">No letter inside this capsule.</p>}
              </div>
              {viewing.photos.length ? (
                <div className="capsule-photo-grid">
                  {viewing.photos.map((photo, index) => (
                    <img key={index} src={photo} alt={`Capsule photo ${index + 1}`} loading="lazy" />
                  ))}
                </div>
              ) : null}
            </div>
          )
        ) : null}
      </Modal>
    </div>
  );
}
