import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { XIcon } from '../dashboard/icons';
import { initials } from './adminApi';

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="adm-page-head">
      <div>
        <p className="adm-eyebrow">
          <span className="adm-eyebrow-dot" />
          {eyebrow}
        </p>
        <h1 className="adm-page-title">{title}</h1>
        {description ? <p className="adm-page-description">{description}</p> : null}
      </div>
      {actions ? <div className="adm-head-actions">{actions}</div> : null}
    </header>
  );
}

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'danger' | 'dark' | 'warning';

export function AdminBadge({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) {
  return <span className={`adm-badge adm-badge-${tone}`}>{children}</span>;
}

export function AdminAvatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span className="adm-avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }}>
      {initials(name || 'Admin')}
    </span>
  );
}

export function AdminPerson({ name, meta, avatar = true }: { name: string; meta?: string; avatar?: boolean }) {
  return (
    <span className="adm-person">
      {avatar ? <AdminAvatar name={name} /> : null}
      <span className="adm-person-copy">
        <span className="adm-person-name">{name || 'Untitled'}</span>
        {meta ? <span className="adm-person-meta">{meta}</span> : null}
      </span>
    </span>
  );
}

export function AdminLoading({ label = 'Loading admin data…' }: { label?: string }) {
  return (
    <div className="adm-loading">
      <span className="adm-spinner" />
      <span>{label}</span>
    </div>
  );
}

export function AdminEmpty({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="adm-empty">
      {icon ? <span className="adm-empty-icon">{icon}</span> : null}
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action ? <div className="adm-empty-action">{action}</div> : null}
    </div>
  );
}

export function AdminErrorBanner({ message }: { message: string }) {
  return <div className="adm-form-error">{message}</div>;
}

export function AdminStatCard({
  label,
  value,
  hint,
  icon,
  accent,
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon: ReactNode;
  accent?: boolean;
}) {
  return (
    <article className={`adm-stat-card${accent ? ' is-accent' : ''}`}>
      <div className="adm-stat-top">
        <span className="adm-stat-label">{label}</span>
        <span className="adm-stat-icon">{icon}</span>
      </div>
      <strong className="adm-stat-value">{value}</strong>
      {hint ? <span className="adm-stat-hint">{hint}</span> : null}
    </article>
  );
}

export function AdminModal({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide = false,
  busy = false,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  busy?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose, busy]);

  if (!open) return null;

  return createPortal(
    <div
      className="adm-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className={`adm-modal${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="adm-modal-head">
          <div>
            <h2 className="adm-modal-title">{title}</h2>
            {subtitle ? <p className="adm-modal-sub">{subtitle}</p> : null}
          </div>
          <button type="button" className="adm-icon-button" onClick={onClose} aria-label="Close" disabled={busy}>
            <XIcon size={18} />
          </button>
        </div>
        <div className="adm-modal-body">{children}</div>
        {footer ? <div className="adm-modal-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function AdminConfirm({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AdminModal
      open={open}
      title={title}
      subtitle="This action cannot be undone."
      onClose={onCancel}
      busy={busy}
      footer={
        <>
          <button type="button" className="adm-button adm-button-ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="adm-button adm-button-danger-solid" onClick={onConfirm} disabled={busy}>
            {busy ? 'Deleting…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="adm-confirm-copy">{message}</p>
    </AdminModal>
  );
}
