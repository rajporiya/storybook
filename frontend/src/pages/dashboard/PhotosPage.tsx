import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, formatDate, type Album, type LibraryPhoto } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { EmptyState, Field, Modal, PageHeader, PhotoPicker, Spinner } from '../../dashboard/components';
import {
  CameraIcon,
  LibraryIcon,
  PhotosIcon,
  PlusIcon,
  TrashIcon,
  XIcon,
} from '../../dashboard/icons';

type Tab = 'albums' | 'library';

export function PhotosPage() {
  const { toast, dataVersion, openComposer } = useDashboard();
  const [tab, setTab] = useState<Tab>('albums');
  const [albums, setAlbums] = useState<Album[]>([]);
  const [photos, setPhotos] = useState<LibraryPhoto[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [folder, setFolder] = useState('All photos');

  const [albumModal, setAlbumModal] = useState(false);
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumDescription, setAlbumDescription] = useState('');
  const [albumPhotos, setAlbumPhotos] = useState<string[]>([]);
  const [albumBusy, setAlbumBusy] = useState(false);
  const [albumError, setAlbumError] = useState('');

  const [openAlbum, setOpenAlbum] = useState<Album | null>(null);
  const [albumAddPhotos, setAlbumAddPhotos] = useState<string[]>([]);
  const [albumAdding, setAlbumAdding] = useState(false);

  const [libraryModal, setLibraryModal] = useState(false);
  const [libraryPhotos, setLibraryPhotos] = useState<string[]>([]);
  const [libraryFolder, setLibraryFolder] = useState('');
  const [libraryCaption, setLibraryCaption] = useState('');
  const [libraryBusy, setLibraryBusy] = useState(false);
  const [libraryError, setLibraryError] = useState('');

  const [lightbox, setLightbox] = useState<LibraryPhoto | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([
      api<{ albums: Album[] }>('/family/albums'),
      api<{ photos: LibraryPhoto[]; folders: string[] }>('/family/library'),
    ])
      .then(([albumPayload, libraryPayload]) => {
        setAlbums(albumPayload.albums);
        setPhotos(libraryPayload.photos);
        setFolders(libraryPayload.folders);
      })
      .catch((err) => toast(err instanceof Error ? err.message : 'Could not load your photos'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion]);

  const visiblePhotos = useMemo(
    () => (folder === 'All photos' ? photos : photos.filter((photo) => photo.folder === folder)),
    [photos, folder],
  );

  const createAlbum = async (event: FormEvent) => {
    event.preventDefault();
    if (!albumTitle.trim()) return;
    setAlbumBusy(true);
    setAlbumError('');
    try {
      const payload = await api<{ album: Album }>('/family/albums', {
        method: 'POST',
        body: JSON.stringify({ title: albumTitle.trim(), description: albumDescription.trim(), photos: albumPhotos }),
      });
      setAlbums((current) => [payload.album, ...current]);
      setAlbumModal(false);
      setAlbumTitle('');
      setAlbumDescription('');
      setAlbumPhotos([]);
      toast('Album created');
    } catch (err) {
      setAlbumError(err instanceof Error ? err.message : 'Could not create that album');
    } finally {
      setAlbumBusy(false);
    }
  };

  const addToAlbum = async () => {
    if (!openAlbum || !albumAddPhotos.length) return;
    setAlbumAdding(true);
    try {
      const payload = await api<{ album: Album }>(`/family/albums/${openAlbum.id}/photos`, {
        method: 'POST',
        body: JSON.stringify({ photos: albumAddPhotos }),
      });
      setOpenAlbum(payload.album);
      setAlbums((current) => current.map((album) => (album.id === payload.album.id ? payload.album : album)));
      setAlbumAddPhotos([]);
      toast('Photos added to the album');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add those photos');
    } finally {
      setAlbumAdding(false);
    }
  };

  const deleteAlbum = async (album: Album) => {
    if (!window.confirm(`Delete “${album.title}” and its photos from this album?`)) return;
    try {
      await api(`/family/albums/${album.id}`, { method: 'DELETE' });
      setAlbums((current) => current.filter((entry) => entry.id !== album.id));
      setOpenAlbum(null);
      toast('Album deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete that album');
    }
  };

  const uploadLibrary = async (event: FormEvent) => {
    event.preventDefault();
    if (!libraryPhotos.length) {
      setLibraryError('Choose at least one photo');
      return;
    }
    setLibraryBusy(true);
    setLibraryError('');
    try {
      const payload = await api<{ photos: LibraryPhoto[] }>('/family/library', {
        method: 'POST',
        body: JSON.stringify({ photos: libraryPhotos, folder: libraryFolder.trim() || 'Uncategorised', caption: libraryCaption.trim() }),
      });
      setPhotos((current) => [...payload.photos, ...current]);
      const nextFolders = Array.from(new Set([...folders, ...payload.photos.map((photo) => photo.folder)])).sort();
      setFolders(nextFolders);
      setLibraryModal(false);
      setLibraryPhotos([]);
      setLibraryCaption('');
      toast('Photos saved to the family library');
    } catch (err) {
      setLibraryError(err instanceof Error ? err.message : 'Could not add those photos');
    } finally {
      setLibraryBusy(false);
    }
  };

  const deleteLibraryPhoto = async (photo: LibraryPhoto) => {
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
        title="Photos"
        description="Albums that keep the day, the story and the voices together. One shared library for everything the family uploads."
        actions={
          <>
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setLibraryModal(true)}>
              <CameraIcon size={17} />
              Upload photos
            </button>
            <button type="button" className="dash-button dash-button-primary" onClick={() => setAlbumModal(true)}>
              <PlusIcon size={17} />
              New album
            </button>
          </>
        }
      />

      <div className="dash-toolbar">
        <div className="dash-segmented" role="tablist" aria-label="Photos view">
          <button type="button" role="tab" aria-selected={tab === 'albums'} className={tab === 'albums' ? 'is-active' : ''} onClick={() => setTab('albums')}>
            Albums <span className="dash-tab-count">{albums.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === 'library'} className={tab === 'library' ? 'is-active' : ''} onClick={() => setTab('library')}>
            Library <span className="dash-tab-count">{photos.length}</span>
          </button>
        </div>
        {tab === 'library' ? (
          <div className="dash-folder-row">
            {['All photos', ...folders.slice(0, 5)].map((entry) => (
              <button
                key={entry}
                type="button"
                className={`dash-folder-chip${folder === entry ? ' is-active' : ''}`}
                onClick={() => setFolder(entry)}
              >
                {entry}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {loading ? (
        <Spinner label="Opening your photos…" />
      ) : tab === 'albums' ? (
        albums.length ? (
          <div className="album-grid">
            {albums.map((album) => (
              <button type="button" className="album-card" key={album.id} onClick={() => { setOpenAlbum(album); setAlbumAddPhotos([]); }}>
                <span className="album-cover">
                  {album.cover ? <img src={album.cover} alt="" loading="lazy" /> : <span className="album-cover-empty"><PhotosIcon size={30} /></span>}
                  <span className="album-count">{album.photos.length} {album.photos.length === 1 ? 'photo' : 'photos'}</span>
                </span>
                <span className="album-card-copy">
                  <strong>{album.title}</strong>
                  <small>{album.description || 'A family album'}</small>
                </span>
              </button>
            ))}
            <button type="button" className="album-card album-card-new" onClick={() => setAlbumModal(true)}>
              <span className="album-new-icon"><PlusIcon size={24} /></span>
              <strong>Make a new album</strong>
              <small>A day, a person, a year</small>
            </button>
          </div>
        ) : (
          <EmptyState
            icon={<PhotosIcon size={26} />}
            title="Put the photos in one place"
            text="Make an album for a holiday, a birthday or a whole year. Each picture can keep its date, its story and a voice note."
            action={
              <button type="button" className="dash-button dash-button-primary" onClick={() => setAlbumModal(true)}>
                <PlusIcon size={17} />
                Create your first album
              </button>
            }
          />
        )
      ) : visiblePhotos.length ? (
        <div className="library-grid">
          {visiblePhotos.map((photo) => (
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
          title="The family library is empty"
          text="Upload the photos you want to keep, sorted into folders. They can be used in albums, capsules, timelines and printed books."
          action={
            <button type="button" className="dash-button dash-button-primary" onClick={() => setLibraryModal(true)}>
              <CameraIcon size={17} />
              Upload photos
            </button>
          }
        />
      )}

      <div className="dash-tip-strip">
        <span className="dash-tip-icon"><PhotosIcon size={18} /></span>
        <p><strong>Photos uploaded into an album stay in the album.</strong> Photos you add to the Library can be picked for albums, capsules, timelines and prints.</p>
        <button type="button" className="dash-text-button" onClick={() => openComposer()}>Add a memory instead</button>
      </div>

      <Modal
        open={albumModal}
        onClose={() => setAlbumModal(false)}
        title="New album"
        subtitle="Give the photos somewhere to live together."
        wide
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setAlbumModal(false)}>Cancel</button>
            <button type="submit" form="new-album-form" className="dash-button dash-button-primary" disabled={!albumTitle.trim() || albumBusy}>
              {albumBusy ? 'Creating…' : 'Create album'}
            </button>
          </div>
        }
      >
        <form id="new-album-form" className="dash-form" onSubmit={createAlbum}>
          <Field label="Album name">
            <input className="dash-input" value={albumTitle} onChange={(event) => setAlbumTitle(event.target.value)} maxLength={120} placeholder="e.g. Summer at the coast" autoFocus />
          </Field>
          <Field label="A note about this album" optional>
            <textarea className="dash-textarea" rows={3} value={albumDescription} onChange={(event) => setAlbumDescription(event.target.value)} maxLength={600} placeholder="Who was there, where it was, why it matters…" />
          </Field>
          <Field label="Photos" optional>
            <PhotoPicker photos={albumPhotos} onChange={setAlbumPhotos} label="Add photos to the album" />
          </Field>
          {albumError ? <p className="dash-form-error" role="alert">{albumError}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(openAlbum)}
        onClose={() => setOpenAlbum(null)}
        title={openAlbum?.title ?? 'Album'}
        subtitle={openAlbum?.description || `${openAlbum?.photos.length ?? 0} photos`}
        wide
        footer={
          openAlbum ? (
            <div className="dash-modal-actions dash-modal-actions-between">
              <button type="button" className="dash-button dash-button-danger-ghost" onClick={() => void deleteAlbum(openAlbum)}>
                <TrashIcon size={16} />
                Delete album
              </button>
              <button type="button" className="dash-button dash-button-ghost" onClick={() => setOpenAlbum(null)}>Close</button>
            </div>
          ) : null
        }
      >
        {openAlbum ? (
          <div className="album-detail">
            {openAlbum.photos.length ? (
              <div className="album-detail-grid">
                {openAlbum.photos.map((photo) => (
                  <figure key={photo.id} className="album-detail-photo">
                    <img src={photo.url} alt={photo.caption || ''} loading="lazy" />
                    {(photo.caption || photo.date) ? (
                      <figcaption>
                        {photo.caption ? <strong>{photo.caption}</strong> : null}
                        {photo.date ? <small>{formatDate(photo.date, false)}</small> : null}
                      </figcaption>
                    ) : null}
                  </figure>
                ))}
              </div>
            ) : (
              <p className="dash-modal-empty">No photos in this album yet. Add the first ones below.</p>
            )}
            <div className="album-add-block">
              <PhotoPicker photos={albumAddPhotos} onChange={setAlbumAddPhotos} label="Add more photos" hint="JPG, PNG or HEIC · up to 10 at a time" />
              {albumAddPhotos.length ? (
                <button type="button" className="dash-button dash-button-primary" onClick={() => void addToAlbum()} disabled={albumAdding}>
                  {albumAdding ? 'Adding…' : `Add ${albumAddPhotos.length} ${albumAddPhotos.length === 1 ? 'photo' : 'photos'}`}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={libraryModal}
        onClose={() => setLibraryModal(false)}
        title="Upload to the library"
        subtitle="The shared shelf for the photos and videos your family wants to keep."
        wide
        footer={
          <div className="dash-modal-actions">
            <button type="button" className="dash-button dash-button-ghost" onClick={() => setLibraryModal(false)}>Cancel</button>
            <button type="submit" form="library-upload-form" className="dash-button dash-button-primary" disabled={libraryBusy}>
              {libraryBusy ? 'Uploading…' : 'Save to library'}
            </button>
          </div>
        }
      >
        <form id="library-upload-form" className="dash-form" onSubmit={uploadLibrary}>
          <Field label="Photos">
            <PhotoPicker photos={libraryPhotos} onChange={setLibraryPhotos} label="Choose photos" />
          </Field>
          <div className="dash-form-row">
            <Field label="Folder" hint="A person, a place, or a year">
              <input className="dash-input" value={libraryFolder} onChange={(event) => setLibraryFolder(event.target.value)} maxLength={80} placeholder="e.g. Mum" list="library-folders" />
              <datalist id="library-folders">
                {folders.map((entry) => <option key={entry} value={entry} />)}
              </datalist>
            </Field>
            <Field label="Caption" optional>
              <input className="dash-input" value={libraryCaption} onChange={(event) => setLibraryCaption(event.target.value)} maxLength={600} placeholder="A short note" />
            </Field>
          </div>
          {libraryError ? <p className="dash-form-error" role="alert">{libraryError}</p> : null}
        </form>
      </Modal>

      {lightbox ? (
        <div className="dash-lightbox" onMouseDown={(event) => { if (event.target === event.currentTarget) setLightbox(null); }}>
          <div className="dash-lightbox-panel">
            <div className="dash-lightbox-head">
              <span className="dash-pill dash-pill-soft">{lightbox.folder}</span>
              <div className="dash-lightbox-actions">
                <button type="button" className="dash-icon-button" onClick={() => void deleteLibraryPhoto(lightbox)} aria-label="Delete photo">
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
