import { useEffect, useState } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { Brand } from './Brand';
import { ArrowRight, Close, Menu } from './icons';

const navLinks = [
  { label: 'Home', href: '/home' },
  { label: 'About', href: '/about-us' },
  { label: 'Our Stories', href: '/stories' },
  { label: 'Memory Books', href: '/memory-books' },
  { label: 'Pricing', href: '/pricing' },
];

/**
 * New public-site navbar used only by the new Home and About pages.
 * The original navbar (landing/Chrome.tsx and components/Header.tsx) is left untouched.
 */
export function NewNav() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [signedIn, setSignedIn] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.localStorage.getItem('storybook.token'));
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setSignedIn(Boolean(window.localStorage.getItem('storybook.token')));
  }, [pathname]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const isActive = (href: string) =>
    pathname === href || (href !== '/home' && pathname.startsWith(`${href}/`));

  return (
    <header className="ps-nav-wrap">
      <div className="ps-nav-scrim" data-open={open ? 'true' : 'false'} onClick={() => setOpen(false)} aria-hidden="true" />
      <div className="ps-nav-shell">
        <div className={`ps-nav${scrolled ? ' is-scrolled' : ''}`}>
          <Brand href="/home" />

          <nav className="ps-nav-links" aria-label="Public site">
            {navLinks.map((item) => {
              const active = isActive(item.href);
              return (
                <a
                  key={item.href}
                  className={`ps-nav-link${active ? ' is-active' : ''}`}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="ps-nav-actions">
            {signedIn ? (
              <a className="ps-nav-cta" href="/dashboard/our-family">
                Open dashboard
                <span className="ps-nav-cta-tile" aria-hidden="true">
                  <ArrowRight size={15} />
                </span>
              </a>
            ) : (
              <>
                <a className="ps-nav-login" href="/home/login">
                  Log in
                </a>
                <a className="ps-nav-cta" href="/home/signup">
                  Start for free
                  <span className="ps-nav-cta-tile" aria-hidden="true">
                    <ArrowRight size={15} />
                  </span>
                </a>
              </>
            )}

            <button
              type="button"
              className="ps-nav-burger"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="ps-mobile-nav"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <Close /> : <Menu />}
            </button>
          </div>
        </div>

        <div id="ps-mobile-nav" className="ps-nav-mobile" data-open={open ? 'true' : 'false'}>
          <nav className="ps-nav-mobile-links" aria-label="Public site mobile">
            {navLinks.map((item) => {
              const active = isActive(item.href);
              return (
                <a
                  key={item.href}
                  className={`ps-nav-mobile-link${active ? ' is-active' : ''}`}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                  <ArrowRight size={16} />
                </a>
              );
            })}
          </nav>
          <div className="ps-nav-mobile-actions">
            {signedIn ? (
              <a className="ps-nav-cta ps-nav-mobile-cta" href="/dashboard/our-family" onClick={() => setOpen(false)}>
                Open dashboard
              </a>
            ) : (
              <>
                <a className="ps-btn ps-btn-ghost ps-nav-mobile-btn" href="/home/login" onClick={() => setOpen(false)}>
                  Log in
                </a>
                <a className="ps-btn ps-btn-primary ps-nav-mobile-btn" href="/home/signup" onClick={() => setOpen(false)}>
                  Start for free
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
