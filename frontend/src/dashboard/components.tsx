import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { preparePhotos, toneFor, type Member } from './api';
import { CameraIcon, PlusIcon, XIcon } from './icons';

export function Avatar({ name, size = 44, tone, ring = false }: { name: string; size?: number; tone?: string; ring?: boolean }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span
      className={`dash-avatar${ring ? ' dash-avatar-ring' : ''}`}
      style={{ width: size, height: size, background: tone ?? toneFor(name || 'you'), fontSize: Math.round(size * 0.36) }}
      aria-hidden="true"
    >
      {initials || 'Y'}
    </span>
  );
}

export function AvatarStack({ members, max = 4, size = 42 }: { members: Member[]; max?: number; size?: number }) {
  const visible = members.slice(0, max);
  const extra = members.length - visible.length;
  return (
    <span className="dash-avatar-stack">
      {visible.map((member) => (
        <Avatar key={member.id} name={member.name} size={size} ring />
      ))}
      {extra > 0 ? (
        <span className="dash-avatar dash-avatar-ring dash-avatar-more" style={{ width: size, height: size, fontSize: size * 0.3 }}>
          +{extra}
        </span>
      ) : null}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide = false,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  dismissible?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (dismissible && event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open, onClose, dismissible]);

  if (!open) return null;
  return createPortal(
    <div
      className="dash-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`dash-modal${wide ? ' dash-modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="dash-modal-head">
          <div>
            <h2 className="dash-modal-title">{title}</h2>
            {subtitle ? <p className="dash-modal-subtitle">{subtitle}</p> : null}
          </div>
          {dismissible ? (
            <button type="button" className="dash-icon-button" onClick={onClose} aria-label="Close">
              <XIcon size={19} />
            </button>
          ) : null}
        </div>
        <div className="dash-modal-body">{children}</div>
        {footer ? <div className="dash-modal-footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function PhotoPicker({
  photos,
  onChange,
  max = 10,
  label = 'Add photos',
  hint,
}: {
  photos: string[];
  onChange: (photos: string[]) => void;
  max?: number;
  label?: string;
  hint?: string;
}) {
  const hintText = hint ?? `JPG, PNG or HEIC · ${max === 1 ? 'one photo' : `up to ${max} photos`}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const add = async (files: FileList | File[]) => {
    setError('');
    const room = max - photos.length;
    if (room <= 0) {
      setError(`You can add up to ${max} photos.`);
      return;
    }
    const list = Array.from(files);
    const oversize = list.some((file) => file.size > 20 * 1024 * 1024);
    if (oversize) {
      setError('Each photo needs to be under 20MB.');
      return;
    }
    setBusy(true);
    try {
      const prepared = await preparePhotos(list, room);
      if (!prepared.length) {
        setError('Please choose JPG, PNG or HEIC photos.');
        return;
      }
      onChange([...photos, ...prepared].slice(0, max));
    } catch {
      setError('One of those photos could not be read. Please try another.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="dash-photo-picker"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        if (event.dataTransfer.files?.length) void add(event.dataTransfer.files);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif,.heic,.heif"
        multiple
        className="dash-file-input"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          // Copy the selection before clearing the input: the FileList is live, so
          // resetting the value empties the captured list and the photos are lost.
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (files.length) void add(files);
        }}
      />
      {photos.length ? (
        <div className="dash-photo-grid">
          {photos.map((photo, index) => (
            <div className="dash-photo-tile" key={`${photo.slice(-24)}-${index}`}>
              {/^data:image\/hei/i.test(photo) ? (
                <span className="dash-photo-heic">HEIC</span>
              ) : (
                <img src={photo} alt={`Selected photo ${index + 1}`} />
              )}
              <button
                type="button"
                className="dash-photo-remove"
                aria-label="Remove photo"
                onClick={() => onChange(photos.filter((_, photoIndex) => photoIndex !== index))}
              >
                <XIcon size={13} />
              </button>
            </div>
          ))}
          {photos.length < max ? (
            <button type="button" className="dash-photo-add" onClick={() => inputRef.current?.click()} disabled={busy}>
              <PlusIcon size={18} />
              <span>{busy ? 'Adding…' : 'Add'}</span>
            </button>
          ) : null}
        </div>
      ) : (
        <button type="button" className="dash-photo-drop" onClick={() => inputRef.current?.click()} disabled={busy}>
          <span className="dash-photo-drop-icon">
            <CameraIcon size={20} />
          </span>
          <span className="dash-photo-drop-title">{busy ? 'Adding photos…' : label}</span>
          <span className="dash-photo-drop-hint">{hintText}</span>
        </button>
      )}
      {photos.length ? <p className="dash-photo-count">{photos.length} of {max} photos</p> : null}
      {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
    </div>
  );
}

export function Field({ label, hint, children, optional = false }: { label: string; hint?: string; children: ReactNode; optional?: boolean }) {
  return (
    <label className="dash-field">
      <span className="dash-field-label">
        {label}
        {optional ? <span className="dash-optional">optional</span> : null}
      </span>
      {children}
      {hint ? <span className="dash-field-hint">{hint}</span> : null}
    </label>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="dash-page-head">
      <div>
        <span className="dash-eyebrow"><span className="dash-dot dash-dot-pink" />{eyebrow}</span>
        <h1 className="dash-page-title">{title}</h1>
        {description ? <p className="dash-page-text">{description}</p> : null}
      </div>
      {actions ? <div className="dash-page-actions">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="dash-empty">
      <span className="dash-empty-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <label className="dash-toggle">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="dash-toggle-track" aria-hidden="true"><span /></span>
      <span className="dash-toggle-label">{label}</span>
    </label>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="dash-loading" role="status">
      <span className="dash-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function SectionLabel({ children, tone = '#4f46e5', right }: { children: ReactNode; tone?: string; right?: ReactNode }) {
  return (
    <div className="dash-section-head">
      <span className="dash-eyebrow"><span className="dash-dot" style={{ background: tone }} />{children}</span>
      {right}
    </div>
  );
}
