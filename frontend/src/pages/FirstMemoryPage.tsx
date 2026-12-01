import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { LogoMark } from '../landing/ui';
import { useAppStore } from '../store/useAppStore';
import './first-memory.css';

const MAX_PHOTOS = 10;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ACCEPTED_FILES = 'image/jpeg,image/png,image/webp,image/avif,image/gif,.heic,.heif';

type PickedPhoto = {
  id: string;
  name: string;
  dataUrl: string;
  previewable: boolean;
};

type MeResponse = {
  user?: {
    name?: string;
    onboardingComplete?: boolean;
  };
};

function CameraIcon() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read that photo'));
    reader.readAsDataURL(file);
  });
}

async function compressPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const longestSide = Math.max(bitmap.width, bitmap.height);
  const scale = Math.min(1, 1400 / longestSide);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));

  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    return fileToDataUrl(file);
  }

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.8);
}

async function preparePhoto(file: File): Promise<PickedPhoto> {
  const heic = /\.(heic|heif)$/i.test(file.name) || /hei[cf]/i.test(file.type);
  let dataUrl: string;

  if (heic) {
    dataUrl = await fileToDataUrl(file);
  } else {
    try {
      dataUrl = await compressPhoto(file);
    } catch {
      dataUrl = await fileToDataUrl(file);
    }
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    name: file.name,
    dataUrl,
    previewable: !heic,
  };
}

function authHeaders(json = false): HeadersInit {
  const token = window.localStorage.getItem('storybook.token');
  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function FirstMemoryPage() {
  const navigate = useNavigate();
  const storedName = useAppStore((state) => state.user.name);
  const [accountName, setAccountName] = useState(storedName ?? '');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [formError, setFormError] = useState('');
  const [isPreparingPhotos, setIsPreparingPhotos] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSkipping, setIsSkipping] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  useEffect(() => {
    document.title = 'Write your first memory | StoryBook';

    if (!window.localStorage.getItem('storybook.token')) {
      void navigate({ to: '/login' });
      return;
    }

    let active = true;
    fetch('/api/auth/me', { headers: authHeaders() })
      .then(async (response) => {
        if (response.status === 401) {
          window.localStorage.removeItem('storybook.token');
          if (active) void navigate({ to: '/login' });
          return null;
        }
        return (await response.json().catch(() => null)) as MeResponse | null;
      })
      .then((payload) => {
        if (active && payload?.user?.name) setAccountName(payload.user.name);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [navigate]);

  const firstName = (accountName || storedName || '').trim().split(/\s+/)[0] ?? '';
  const subject = firstName || 'your family';
  const canSave = title.trim().length > 0 && body.trim().length > 0 && !isPreparingPhotos && !isSaving;

  const openPicker = () => {
    if (photos.length >= MAX_PHOTOS || isPreparingPhotos) return;
    fileInputRef.current?.click();
  };

  const addFiles = async (files: File[]) => {
    setPhotoError('');
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      setPhotoError(`You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }

    const valid = files.filter((file) => {
      const isImage = file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name);
      return isImage && file.size <= MAX_FILE_BYTES;
    });
    const tooLarge = files.some((file) => file.size > MAX_FILE_BYTES);
    const accepted = valid.slice(0, room);

    if (tooLarge) setPhotoError('Each photo needs to be under 20MB.');
    else if (accepted.length < files.length) setPhotoError(`You can add up to ${MAX_PHOTOS} photos.`);
    else if (accepted.length === 0 && files.length > 0) setPhotoError('Please choose JPG, PNG or HEIC photos.');

    if (accepted.length === 0) return;

    setIsPreparingPhotos(true);
    try {
      const prepared = await Promise.all(accepted.map(preparePhoto));
      setPhotos((current) => [...current, ...prepared].slice(0, MAX_PHOTOS));
    } catch {
      setPhotoError('One of those photos could not be read. Please try another.');
    } finally {
      setIsPreparingPhotos(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length) void addFiles(files);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    void addFiles(Array.from(event.dataTransfer.files ?? []));
  };

  const handleDropzoneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  };

  const removePhoto = (id: string) => {
    setPhotos((current) => current.filter((photo) => photo.id !== id));
    setPhotoError('');
  };

  const finishOnboarding = async () => {
    document.title = 'StoryBook';
    await navigate({ to: '/dashboard/our-family', replace: true });
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave) return;

    setFormError('');
    setIsSaving(true);
    try {
      const response = await fetch('/api/onboarding/first-memory', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          photos: photos.map((photo) => photo.dataUrl),
        }),
      });

      if (response.status === 401) {
        window.localStorage.removeItem('storybook.token');
        await navigate({ to: '/login' });
        return;
      }

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setFormError(payload?.error ?? 'Could not save your memory. Please try again.');
        return;
      }
      await finishOnboarding();
    } catch {
      setFormError('Could not reach the server. Check your connection and try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSkip = async () => {
    if (isSkipping) return;
    setIsSkipping(true);
    try {
      await fetch('/api/onboarding/skip', { method: 'POST', headers: authHeaders() });
    } catch {
      // Looking around should never be blocked by the network.
    }
    await finishOnboarding();
  };

  return (
    <div className="fm-page">
      <header className="fm-header">
        <a className="fm-logo" href="/" aria-label="StoryBook home">
          <LogoMark className="fm-logo-mark" />
          StoryBook
        </a>
      </header>

      <main className="fm-main">
        <section className="fm-hero">
          <span className="fm-badge">
            <span className="fm-badge-dot" aria-hidden="true" />
            Private memory
          </span>

          <h1 className="fm-title">
            Write your
            <br />
            first <span className="fm-accent">memory</span>
          </h1>

          <p className="fm-subtitle">
            Start {subject} with something simple: a moment you don’t want to lose.
          </p>

          <p className="fm-look-row">
            Not ready yet?{' '}
            <button type="button" className="fm-text-link" onClick={handleSkip} disabled={isSkipping}>
              Look around first
            </button>
          </p>
        </section>

        <form className="fm-card" onSubmit={handleSave} noValidate>
          <input
            ref={fileInputRef}
            type="file"
            className="fm-file-input"
            accept={ACCEPTED_FILES}
            multiple
            onChange={handleFileChange}
            onClick={(event) => event.stopPropagation()}
            tabIndex={-1}
            aria-hidden="true"
          />

          <div
            className={`fm-dropzone${photos.length ? ' fm-dropzone--filled' : ''}${isDragging ? ' is-dragging' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={photos.length ? 'Add more photos' : 'Add a photo'}
            onClick={openPicker}
            onKeyDown={handleDropzoneKeyDown}
            onDragEnter={(event) => {
              event.preventDefault();
              dragDepth.current += 1;
              setIsDragging(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={(event) => {
              event.preventDefault();
              dragDepth.current = Math.max(0, dragDepth.current - 1);
              if (dragDepth.current === 0) setIsDragging(false);
            }}
            onDrop={handleDrop}
          >
            {photos.length === 0 ? (
              <>
                <span className="fm-camera-tile">
                  <CameraIcon />
                </span>
                <span className="fm-dropzone-title">Add a photo</span>
                <span className="fm-dropzone-note">Optional. JPG, PNG or HEIC. Up to 10 photos</span>
              </>
            ) : (
              <>
                <div className="fm-photo-grid">
                  {photos.map((photo) => (
                    <div className="fm-photo" key={photo.id}>
                      {photo.previewable ? (
                        <img src={photo.dataUrl} alt={photo.name} />
                      ) : (
                        <span className="fm-photo-file" aria-hidden="true">
                          HEIC
                        </span>
                      )}
                      <button
                        type="button"
                        className="fm-photo-remove"
                        aria-label={`Remove ${photo.name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          removePhoto(photo.id);
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {photos.length < MAX_PHOTOS ? (
                    <span className="fm-photo-add" aria-hidden="true">
                      <PlusIcon />
                    </span>
                  ) : null}
                </div>
                <span className="fm-dropzone-note">
                  {isPreparingPhotos ? 'Adding photos…' : `${photos.length} of ${MAX_PHOTOS} photos · drag more here`}
                </span>
              </>
            )}
            {isPreparingPhotos && photos.length === 0 ? (
              <span className="fm-dropzone-note fm-dropzone-note--status">Adding photos…</span>
            ) : null}
          </div>

          {photoError ? (
            <p className="fm-photo-error" role="status">
              {photoError}
            </p>
          ) : null}

          <label className="fm-label" htmlFor="fm-memory-title">
            Title
          </label>
          <input
            id="fm-memory-title"
            className="fm-input"
            type="text"
            value={title}
            maxLength={120}
            placeholder="e.g. The flute at the Yamuna"
            autoComplete="off"
            onChange={(event) => setTitle(event.target.value)}
          />

          <label className="fm-label" htmlFor="fm-memory-body">
            Your memory
          </label>
          <textarea
            id="fm-memory-body"
            className="fm-textarea"
            value={body}
            maxLength={5000}
            placeholder="Write a few sentences about this memory. What happened? Who was there? How did it feel?"
            onChange={(event) => setBody(event.target.value)}
          />

          {formError ? (
            <p className="fm-form-error" role="alert">
              {formError}
            </p>
          ) : null}

          <button type="submit" className="fm-save" disabled={!canSave}>
            <span>{isSaving ? 'Saving…' : 'Save & Continue'}</span>
            <span className="fm-save-tile" aria-hidden="true">
              <ArrowUpRightIcon />
            </span>
          </button>

          <p className="fm-helper">Add a title and a few words to save it. A photo is optional.</p>
        </form>

        <p className="fm-footnote">
          This will be the first memory in {subject}. It won’t appear on the public feed.
        </p>

        <button type="button" className="fm-skip" onClick={handleSkip} disabled={isSkipping}>
          I&apos;ll look around first
        </button>
      </main>
    </div>
  );
}
