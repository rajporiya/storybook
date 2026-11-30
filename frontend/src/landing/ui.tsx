import { useSyncExternalStore, type ReactNode } from 'react';

/* ------------------------------------------------------------------ */
/* Shared paused state (ring + marquees)                              */
/* ------------------------------------------------------------------ */
let paused = false;
const listeners = new Set<() => void>();

export function setPaused(value: boolean) {
  if (value === paused) return;
  paused = value;
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const getPaused = () => paused;
const getServerPaused = () => false;

export function usePaused() {
  return useSyncExternalStore(subscribe, getPaused, getServerPaused);
}

/* ------------------------------------------------------------------ */
/* Icons                                                              */
/* ------------------------------------------------------------------ */
type IconProps = { size?: number; className?: string; strokeWidth?: number };

export function ArrowRight({ size = 18, className, strokeWidth = 2.4 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

export function ArrowDown({ size = 16, className, strokeWidth = 2.6 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </svg>
  );
}

export function Plus({ size = 18, className, strokeWidth = 2.8 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

export function ChevronDown({ size = 18, className, strokeWidth = 2.5 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function Lock({ size = 18, className, strokeWidth = 2.4 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function MenuIcon({ size = 22, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5h16" /><path d="M4 12h16" /><path d="M4 19h16" />
    </svg>
  );
}

export function XIcon({ size = 22, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18" /><path d="m6 6 12 12" />
    </svg>
  );
}

export function PlayIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={1} aria-hidden="true">
      <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
    </svg>
  );
}

export function PauseIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Brand + small building blocks                                      */
/* ------------------------------------------------------------------ */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 19 30" aria-hidden="true" focusable="false">
      <circle cx="4" cy="4" r="4" fill="#FF2D87" />
      <rect y="10" width="8" height="20" rx="4" fill="#0A0A0F" />
      <circle cx="15" cy="11" r="4" fill="#2B4BFF" />
      <rect x="11" y="17" width="8" height="13" rx="4" fill="#0A0A0F" />
    </svg>
  );
}

export function Logo({ href = '#top' }: { href?: string }) {
  return (
    <a className="anc-logo" aria-label="Ancestorii home" href={href}>
      <LogoMark className="anc-logo-mark" />
      Ancestorii
    </a>
  );
}

export function Badge({ dot = 'var(--c2)', children }: { dot?: string; children: ReactNode }) {
  return (
    <span className="anc-badge">
      <span className="anc-badge-dot" style={{ background: dot }} />
      {children}
    </span>
  );
}

export function AppBadges({ variant = 'black' }: { variant?: 'black' | 'white' }) {
  return (
    <div className="anc-badges">
      <a href="https://apps.apple.com/app/id6784750387" target="_blank" rel="noopener noreferrer">
        <img src={variant === 'white' ? 'https://www.ancestorii.com/badges/white.svg' : 'https://www.ancestorii.com/badges/black.svg'} alt="Download Ancestorii on the App Store" width={132} height={44} loading="lazy" />
      </a>
      <a href="https://play.google.com/store/apps/details?id=com.ancestorii.app" target="_blank" rel="noopener noreferrer">
        <img src="https://www.ancestorii.com/badges/google.svg" alt="Get Ancestorii on Google Play" width={148} height={44} loading="lazy" />
      </a>
    </div>
  );
}

export function ArrowTile() {
  return <span className="anc-arrow-tile" aria-hidden="true">→</span>;
}

export function PauseButton() {
  const p = usePaused();
  return (
    <button
      type="button"
      className="anc-pause"
      onClick={() => setPaused(!p)}
      aria-label={p ? 'Play the paused photos and questions' : 'Pause the moving photos and questions'}
    >
      {p ? <PlayIcon /> : <PauseIcon />}
      <span>{p ? 'Play' : 'Pause'}</span>
    </button>
  );
}
