import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, formatDate, type LibraryPhoto } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { EmptyState, Field, Modal, PageHeader, PhotoPicker, Spinner } from '../../dashboard/components';
import { CameraIcon, LibraryIcon, PlusIcon, TrashIcon, XIcon } from '../../dashboard/icons';

export function LibraryPage() {
  const { toast, dataVersion } = useDashboard();
  const [photos, setPhotos] = useState<LibraryPhoto[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [folder, setFolder] = useState('All photos');
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [targetFolder, setTargetFolder] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lightbox, setLightbox] = useState<LibraryPhoto | null>(null);

  useEffect(() => {
    setLoading(true);
    api<{ photos: LibraryPhoto[]; folders: string[] }>('/family/library')
      .then((payload) => {
        setPhotos(payload.photos);
        setFolders(payload.folders);
      })
      .catch((err) => toast(err instanceof Error ? err.message : 'Could not load the library'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion]);

  const visible = useMemo(
    () => (folder === 'All photos' ? photos : photos.filter((photo) => photo.folder === folder)),
    [photos, folder],
  );

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!picked.length) {
      setError('Choose at least one photo');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload = await api<{ photos: LibraryPhoto[] }>('/family/library', {
        method: 'POST',
        body: JSON.stringify({ photos: picked, folder: targetFolder.trim() || 'Uncategorised', caption: caption.trim() }),
      });
      setPhotos((current) => [...payload.photos, ...current]);
      setFolders(Array.from(new Set([...folders, ...payload.photos.map((photo) => photo.folder)])).sort());
      setUploadOpen(false);
      setPicked([]);
      setCaption('');
      setTargetFolder('');
      toast('Photos saved to the library');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add those photos');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (photo: LibraryPhoto) => {
    if (!window.confirm('Delete this photo from the family library?')) return;
    try {
      await api(`/family/library/${photo.id}`, { method: 'DELETE' });
      const next = photos.filter((entry) => entry.id !== photo.id);
      setPhotos(next);
      setFolders(Array.from(new Set(next.map((entry) => entry.folder))).sort());
      setLightbox(null);
      toast('Photo deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that photo');
    }
  };

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="My Family"
        title="Library"
        description="One shared shelf for the photos and videos your family wants to keep, sorted into folders."
        actions={
          <button type="button" className="dash-button dash-button-primary" onClick={() => setUploadOpen(true)}>
            <PlusIcon size={17} />
            Add to library
          </button>
        }
      />

      <div className="library-summary">
        <div className="library-summary-item">
          <span className="family-stat-icon family-stat-blue"><LibraryIcon size={17} /></span>
          <strong>{photos.length}</strong>
          <small>Photos kept</small>
        </div>
        <div className="library-summary-item">
          <span className="family-stat-icon family-stat-mint"><LibraryIcon size={17} /></span>
          <strong>{folders.length}</strong>
          <small>Folders</small>
        </div>
        <div className="library-summary-item library-summary-note">
          <small>iPhone HEIC photos are converted to JPEG automatically when they are added.</small>
        </div>
      </div>

      <div className="dash-toolbar">
        <div className="dash-folder-row">
          {['All photos', ...folders].map((entry) => (
            <button key={entry} type="button" className={`dash-folder-chip${folder === entry ? ' is-active' : ''}`} onClick={() => setFolder(entry)}>
              {entry}
              {entry !== 'All photos' ? <span>{photos.filter((photo) => photo.folder === entry).length}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Spinner label="Opening the library…" />
      ) : visible.length ? (
        <div className="library-grid">
          {visible.map((photo) => (
            <button type="button" key={photo.id} className="library-tile" onClick={() => setLightbox(photo)}>
              <img src={photo.photo} alt={photo.caption || 'Family photo'} loading="lazy" />
              <span className="library-tile-meta">
                <strong>{photo.folder}</strong>
                <small>{photo.caption || formatDate(photo.createdAt, false)}</small>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<LibraryIcon size={26} />}
          title={folder === 'All photos' ? 'The library is waiting for its first photo' : `Nothing in ${folder} yet`}
          text="Add the photos you want to keep safe and use again: in albums, capsules, timelines, memories and printed books."
          action={
            <button type="button" className="dash-button dash-button-primary" onClick={() => setUploadOpen(true)}>
              <CameraIcon size={17} />
              Add photos
            </button>
          }
        />
      )}

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Add to the library"
        subtitle="Choose the photos, give them a folder, and they are ready to be used anywhere in the family."
        wide
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setUploadOpen(false)}>Cancel</button>
            <button type="submit" form="library-add-form" className="dash-button dash-button-primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save to library'}
            </button>
          </div>
        }
      >
        <form id="library-add-form" className="dash-form" onSubmit={save}>
          <Field label="Photos">
            <PhotoPicker photos={picked} onChange={setPicked} label="Choose photos" />
          </Field>
          <div className="dash-form-row">
            <Field label="Folder" hint="A person, a place, or a year">
              <input className="dash-input" value={targetFolder} onChange={(event) => setTargetFolder(event.target.value)} maxLength={80} placeholder="e.g. The coast, 1998" list="library-folder-options" />
              <datalist id="library-folder-options">
                {folders.map((entry) => <option key={entry} value={entry} />)}
              </datalist>
            </Field>
            <Field label="Caption" optional>
              <input className="dash-input" value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={600} placeholder="Who or what is in the photo?" />
            </Field>
          </div>
          {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
        </form>
      </Modal>

      {lightbox ? (
        <div className="dash-lightbox" onMouseDown={(event) => { if (event.target === event.currentTarget) setLightbox(null); }}>
          <div className="dash-lightbox-panel">
            <div className="dash-lightbox-head">
              <span className="dash-pill dash-pill-soft">{lightbox.folder}</span>
              <div className="dash-lightbox-actions">
                <button type="button" className="dash-icon-button" onClick={() => void remove(lightbox)} aria-label="Delete photo">
                  <TrashIcon size={18} />
                </button>
                <button type="button" className="dash-icon-button" onClick={() => setLightbox(null)} aria-label="Close">
                  <XIcon size={20} />
                </button>
              </div>
            </div>
            <img className="dash-lightbox-image" src={lightbox.photo} alt={lightbox.caption || 'Family photo'} />
            <div className="dash-lightbox-foot">
              <strong>{lightbox.caption || lightbox.folder}</strong>
              <small>Added {formatDate(lightbox.createdAt)}</small>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
