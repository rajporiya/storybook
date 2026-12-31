import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useRouterState } from '@tanstack/react-router';
import { footerCols } from './data';
import { Logo, MenuIcon, XIcon, AppBadges } from './ui';

const nav = [
  { label: 'Home', href: '/', dot: 'var(--c0)' },
  { label: 'Our Stories', href: '/stories', dot: 'var(--c0)' },
  { label: 'How It Works', href: '/how-it-works', dot: 'var(--c1)' },
  { label: 'Memory Books', href: '/memory-books', dot: 'var(--c2)' },
  { label: 'Pricing', href: '/pricing', dot: 'var(--c3)' },
  { label: 'About', href: '/about', dot: 'var(--c2)' },
];

/** Maps footer link labels to real pages on the site. */
const footerHrefs: Record<string, string> = {
  'How It Works': '/how-it-works',
  'All Features': '/features',
  'Memory Books': '/memory-books',
  'Canvas Prints': '/canvas-prints',
  'Acrylic Prints': '/acrylic-prints',
  Pricing: '/pricing',
  'Why StoryBook Exists': '/about',
  'My Family feed': '/features/my-family',
  'Family questions': '/features/family-questions',
  'Loved Ones': '/features/loved-ones',
  'Photo albums': '/features/photo-albums',
  'Family timeline': '/features/family-timeline',
  'Time capsules': '/features/time-capsules',
  'Family library': '/features/family-library',
  'Voice notes': '/features/voice-notes',
  'Invite family': '/features/invite-family',
  'Writing help': '/features/writing-help',
  'Our Stories': '/stories',
  'Browse by topic': '/stories',
  'Compare platforms': '/compare',
  'Storyworth alternative': '/compare/storyworth-alternative',
  'Remento alternative': '/compare/remento-alternative',
  'Best family memory apps': '/compare/best-family-memory-apps',
  'StoryBook vs Ancestry': '/compare/vs-ancestry',
  'StoryBook vs Google Photos': '/compare/vs-google-photos',
  'StoryBook vs iCloud Albums': '/compare/vs-icloud-albums',
  'StoryBook vs WhatsApp': '/compare/vs-whatsapp',
  'StoryBook vs Facebook Groups': '/compare/vs-facebook-groups',
  'StoryBook vs Tinybeans': '/compare/vs-tinybeans',
  'What is a digital legacy?': '/discover/digital-legacy',
  'What is a living library?': '/discover/living-library',
  'Family stories': '/stories',
  'Food and Recipes stories': '/stories',
  'Childhood stories': '/stories',
  'Love stories': '/stories',
  'Life Lessons stories': '/stories',
  'Traditions stories': '/stories',
  'Travel stories': '/stories',
  'All guides': '/guides',
  'Photos and archives': '/guides/photos-and-archives',
  'Voices and stories': '/guides/voices-and-stories',
  'Questions to ask': '/guides/questions-to-ask',
  Remembrance: '/guides/remembrance',
  'Time capsules and legacy': '/guides/time-capsules-and-legacy',
  'Gifts and occasions': '/guides/gifts-and-occasions',
  'Family history': '/guides/family-history',
};

export function Header() {
  const location = useRouterState({ select: (state) => state.location });
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.localStorage.getItem('storybook.token'));
  });
  const isActive = (href: string) => {
    const [path, hash] = href.split('#', 2);
    return location.pathname === (path || '/') && (!hash || location.hash === `#${hash}`);
  };
  const isFamilyActive = location.pathname.startsWith('/dashboard');

  useEffect(() => {
    setSignedIn(Boolean(window.localStorage.getItem('storybook.token')));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <header className="anc-header">
      <div className="anc-header-inner">
        <Logo href="/" />
        <nav className="anc-nav" aria-label="Main">
          {nav.map((item) => (
            <Link
              className={`anc-nav-link${isActive(item.href) ? ' is-active' : ''}`}
              to={item.href}
              key={item.label}
              aria-current={isActive(item.href) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="anc-header-actions">
          {signedIn ? (
            <>
              <Link
                className={`anc-login${isFamilyActive ? ' is-active' : ''}`}
                to="/dashboard/our-family"
                aria-current={isFamilyActive ? 'page' : undefined}
              >
                My Family
              </Link>
              <Link className="anc-header-cta" to="/dashboard/our-family">
                Open Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link className="anc-login" to="/login">
                Log In
              </Link>
              <Link className="anc-header-cta" to="/signup">
                Start For Free
              </Link>
            </>
          )}
          <button
            type="button"
            className="anc-menu-btn"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <MenuIcon />
          </button>
        </div>
      </div>

      {createPortal(
        <div className="anc-menu-overlay" data-open={open ? 'true' : 'false'} aria-hidden={!open}>
          <div className="anc-menu-panel" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="anc-menu-top">
              <Logo href="/" />
              <button type="button" className="anc-menu-btn" aria-label="Close menu" onClick={() => setOpen(false)}>
                <XIcon />
              </button>
            </div>
            <div className="anc-menu-links">
              {nav.map((item) => (
                <Link
                  className={`anc-menu-link${isActive(item.href) ? ' is-active' : ''}`}
                  to={item.href}
                  key={item.label}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                >
                  <span className="anc-menu-dot" style={{ ['--dot' as string]: item.dot }} />
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="anc-menu-actions">
              {signedIn ? (
                <Link className="anc-menu-signup" to="/dashboard/our-family" onClick={() => setOpen(false)}>
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link className="anc-menu-login" to="/login">
                    Log In
                  </Link>
                  <Link className="anc-menu-signup" to="/signup">
                    Start For Free
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </header>
  );
}

function Facebook() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
    </svg>
  );
}

function FooterGroup({ col }: { col: (typeof footerCols)[number] }) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (window.matchMedia('(max-width: 599px)').matches) setOpen(false);
  }, []);

  return (
    <details
      className="anc-footer-group"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      style={{ ['--dot' as string]: col.dot }}
    >
      <summary className="anc-group-head">
        <span className="anc-group-dot" aria-hidden="true" />
        <span className="anc-group-title">{col.title}</span>
        <svg
          className="anc-group-chevron"
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <ul className="anc-group-list">
        {col.links.map((link) => (
          <li key={link}>
            <a className="anc-footer-link" href={footerHrefs[link] ?? '/#top'}>
              {link}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Footer() {
  return (
    <footer className="anc-footer">
      <div className="anc-wrap">
        <div className="anc-footer-top">
          <div className="anc-footer-brand">
            <Logo href="/" />
            <p className="anc-footer-tagline">Your family's greatest stories. Told together.</p>
            <p className="anc-footer-brandline">
              A private space for the people you invite, a public feed for the stories you choose to share,
              and prints made from your family's photos.
            </p>
            <div className="anc-footer-badges">
              <AppBadges variant="white" />
            </div>
          </div>
          <div className="anc-footer-cols">
            {footerCols.map((col) => (
              <FooterGroup key={col.title} col={col} />
            ))}
          </div>
        </div>
        <div className="anc-footer-bottom">
          <span className="anc-copy">© 2026 StoryBook. All rights reserved.</span>
          <nav className="anc-legal" aria-label="Company">
            <a className="anc-footer-link" href="/privacy">
              Privacy Policy
            </a>
            <a className="anc-footer-link" href="/privacy#your-rights">
              Privacy choices
            </a>
            <a className="anc-footer-link" href="/terms">
              Terms and Conditions
            </a>
            <a className="anc-footer-link" href="/privacy#delete-account">
              Delete your account
            </a>
            <a className="anc-footer-link" href="/privacy#cookies">
              Cookie settings
            </a>
            <a className="anc-footer-link" href="/krishna/CREDITS.md" target="_blank" rel="noopener noreferrer">
              Artwork credits
            </a>
            <a className="anc-footer-link" href="/admin/login">
              Admin
            </a>
          </nav>
          <div className="anc-footer-contact">
            <a href="mailto:support@storybook.com" className="anc-footer-link">
              support@storybook.com
            </a>
            <div className="anc-socials">
              <a
                href="https://www.facebook.com/profile.php?id=61586259749930"
                target="_blank"
                rel="noopener noreferrer"
                className="anc-social"
                aria-label="StoryBook on Facebook"
              >
                <Facebook />
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
