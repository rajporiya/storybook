import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { LogoMark } from '../landing/ui';
import {
  ChevronDownIcon,
  LogoutIcon,
  MenuIcon,
  SearchIcon,
  SettingsIcon,
  SparkleIcon,
  XIcon,
} from '../dashboard/icons';
import { adminApi, clearAdminToken, getAdminToken, type AdminProfile } from './adminApi';
import { AdminContext } from './context';
import { AdminAvatar } from './components';
import { adminNav, adminPageTitles, resourceConfigs } from './resources';
import './admin.css';

type Status = 'loading' | 'ready' | 'error';

export function AdminLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toastState, setToastState] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteResults, setPaletteResults] = useState<{ families: { id: string; name: string; plan: string; members: number; href: string }[]; users: { id: string; name: string; email: string; familyName: string; href: string }[]; memories: { id: string; title: string; familyName: string; href: string }[]; books: { id: string; title: string; familyName: string; status: string; href: string }[] } | null>(null);
  const [paletteBusy, setPaletteBusy] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotQuestion, setCopilotQuestion] = useState('');
  const [copilotAnswer, setCopilotAnswer] = useState('');
  const [copilotBusy, setCopilotBusy] = useState(false);
  const [copilotError, setCopilotError] = useState('');

  const verify = useCallback(async () => {
    if (!getAdminToken()) {
      await navigate({ to: '/admin/login', replace: true });
      return;
    }
    setStatus('loading');
    setError('');
    try {
      const payload = await adminApi<{ admin: AdminProfile }>('/me');
      setAdmin(payload.admin);
      setStatus('ready');
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        clearAdminToken();
        await navigate({ to: '/admin/login', replace: true });
        return;
      }
      setError(err?.message ?? 'Could not verify the administrator session.');
      setStatus('error');
    }
  }, [navigate]);

  useEffect(() => {
    void verify();
  }, [verify]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  // Command palette (⌘K / Ctrl+K) across families, users, memories and books.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (event.key === 'Escape') {
        setPaletteOpen(false);
        setCopilotOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!paletteOpen) return;
    const query = paletteQuery.trim();
    if (!query) {
      setPaletteResults(null);
      return;
    }
    let active = true;
    setPaletteBusy(true);
    const timer = window.setTimeout(async () => {
      try {
        const payload = await adminApi<NonNullable<typeof paletteResults>>(`/search?q=${encodeURIComponent(query)}`);
        if (active) setPaletteResults(payload);
      } catch {
        if (active) setPaletteResults(null);
      } finally {
        if (active) setPaletteBusy(false);
      }
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [paletteQuery, paletteOpen]);

  const askCopilot = async (questionOverride?: string) => {
    const question = (questionOverride ?? copilotQuestion).trim();
    if (!question || copilotBusy) return;
    setCopilotBusy(true);
    setCopilotError('');
    setCopilotAnswer('');
    try {
      const payload = await adminApi<{ answer: string }>('/copilot', { method: 'POST', body: JSON.stringify({ question }) });
      setCopilotAnswer(payload.answer);
    } catch (err: any) {
      setCopilotError(err?.message ?? 'The copilot could not answer right now.');
    } finally {
      setCopilotBusy(false);
    }
  };

  const goTo = (href: string) => {
    setPaletteOpen(false);
    setPaletteQuery('');
    window.location.href = href;
  };

  useEffect(() => {
    if (!toastState) return;
    const timer = window.setTimeout(() => setToastState(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastState]);

  const toast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToastState({ message, tone });
  }, []);

  const signOut = useCallback(async () => {
    try {
      await adminApi('/logout', { method: 'POST' });
    } catch {
      // clearing the local session is the important part
    }
    clearAdminToken();
    await navigate({ to: '/admin/login', replace: true });
  }, [navigate]);

  const currentSection = useMemo(() => {
    const segment = pathname.split('/').filter(Boolean)[1];
    if (!segment) return null;
    const resource = resourceConfigs[segment];
    if (resource) return resource.label;
    return adminPageTitles[segment] ?? null;
  }, [pathname]);

  useEffect(() => {
    document.title = currentSection ? `${currentSection} | StoryBook Admin` : 'Dashboard | StoryBook Admin';
  }, [currentSection]);

  if (status === 'loading' || !admin) {
    return (
      <div className="adm-boot">
        <div className="adm-boot-logo">
          <LogoMark className="adm-boot-mark" />
        </div>
        <span className="adm-spinner" />
        <p>{status === 'error' ? error : 'Opening the administrator dashboard…'}</p>
        {status === 'error' ? (
          <button type="button" className="adm-button adm-button-primary" onClick={() => void verify()}>
            Try again
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <AdminContext.Provider value={{ admin, toast, refreshKey: 0, refresh: () => undefined }}>
      <div className="adm-shell">
        <aside className={`adm-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <div className="adm-brand-row">
            <Link to="/admin" className="adm-brand">
              <span className="adm-brand-tile">
                <LogoMark className="adm-brand-mark" />
              </span>
              <span>StoryBook</span>
              <span className="adm-brand-badge">Admin</span>
            </Link>
            <button type="button" className="adm-icon-button adm-sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
              <XIcon size={18} />
            </button>
          </div>

          <nav className="adm-nav" aria-label="Administration">
            {adminNav.map((group) => (
              <div className="adm-nav-group" key={group.section}>
                <span className="adm-nav-label">{group.section}</span>
                {group.items.map((item) => {
                  const href = item.key ? `/admin/${item.key}` : '/admin';
                  const active = item.key ? pathname === href : pathname === '/admin';
                  return (
                    <Link
                      key={item.key || 'overview'}
                      to={item.key ? '/admin/$resource' : '/admin'}
                      params={item.key ? { resource: item.key } : undefined}
                      className={`adm-nav-link${active ? ' is-active' : ''}`}
                    >
                      <item.icon size={18} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="adm-sidebar-foot">
            <a className="adm-site-link" href="/" target="_blank" rel="noreferrer">
              <SettingsIcon size={16} />
              View public site
            </a>
            <div className="adm-user-card">
              <AdminAvatar name={admin.name} size={36} />
              <span className="adm-user-copy">
                <strong>{admin.name}</strong>
                <small>{admin.email}</small>
              </span>
              <button type="button" className="adm-icon-button" onClick={() => void signOut()} aria-label="Sign out">
                <LogoutIcon size={17} />
              </button>
            </div>
          </div>
        </aside>

        {sidebarOpen ? <button type="button" className="adm-sidebar-overlay" aria-label="Close menu" onClick={() => setSidebarOpen(false)} /> : null}

        <div className="adm-main">
          <header className="adm-topbar">
            <div className="adm-topbar-left">
              <button type="button" className="adm-icon-button adm-menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
                <MenuIcon size={20} />
              </button>
              <span className="adm-topbar-kicker">Platform administration</span>
              <ChevronDownIcon size={14} className="adm-topbar-chevron" />
              <span className="adm-topbar-current">{currentSection ?? 'Dashboard'}</span>
            </div>
            <div className="adm-topbar-actions">
              <button type="button" className="adm-topbar-link" onClick={() => setPaletteOpen(true)} title="Search anything (Ctrl/⌘ K)">
                <SearchIcon size={15} /> Search <kbd style={{ marginLeft: 4, fontSize: 10, opacity: 0.7 }}>⌘K</kbd>
              </button>
              <button
                type="button"
                className="adm-topbar-link"
                onClick={() => {
                  setCopilotOpen(true);
                  setCopilotError('');
                }}
                title="Ask the admin copilot"
              >
                <SparkleIcon size={15} /> Ask Copilot
              </button>
              <a className="adm-topbar-link" href="/" target="_blank" rel="noreferrer">
                View site
              </a>
              <span className="adm-topbar-admin">
                <AdminAvatar name={admin.name} size={30} />
                <span className="adm-topbar-admin-name">{admin.name}</span>
              </span>
            </div>
          </header>

          <main className="adm-content">
            <Outlet />
          </main>
        </div>

        {toastState ? (
          <div className={`adm-toast${toastState.tone === 'error' ? ' is-error' : ''}`} role="status">
            <span className="adm-toast-dot" />
            {toastState.message}
          </div>
        ) : null}

        {paletteOpen ? (
          <div className="adm-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaletteOpen(false); }}>
            <div className="adm-modal" role="dialog" aria-modal="true" aria-label="Command palette" style={{ maxWidth: 620 }}>
              <div className="adm-modal-head">
                <div>
                  <h2 className="adm-modal-title">Jump anywhere</h2>
                  <p className="adm-modal-sub">Search families, users, memories and memory books — or ask the copilot.</p>
                </div>
                <button type="button" className="adm-icon-button" onClick={() => setPaletteOpen(false)} aria-label="Close"><XIcon size={18} /></button>
              </div>
              <div className="adm-modal-body">
                <input
                  className="feat-input"
                  autoFocus
                  value={paletteQuery}
                  onChange={(event) => setPaletteQuery(event.target.value)}
                  placeholder="Type a family, person, memory or book…"
                />
                <div className="feat-row" style={{ marginTop: 10 }}>
                  <button type="button" className="adm-button adm-button-ghost" onClick={() => { setPaletteOpen(false); setCopilotQuestion(paletteQuery.trim() ? `Tell me about anything matching “${paletteQuery.trim()}”` : ''); setCopilotOpen(true); }}>
                    <SparkleIcon size={14} /> Ask Copilot {paletteQuery.trim() ? `about “${paletteQuery.trim()}”` : ''}
                  </button>
                  {['/admin/analytics', '/admin/moderation', '/admin/billing', '/admin/operations', '/admin/security'].map((href) => (
                    <button key={href} type="button" className="feat-chip is-slate" style={{ border: 0, cursor: 'pointer' }} onClick={() => goTo(href)}>
                      {href.replace('/admin/', '').replace('-', ' ')}
                    </button>
                  ))}
                </div>
                <div style={{ marginTop: 14, display: 'grid', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                  {paletteBusy ? <span className="feat-muted">Searching…</span> : null}
                  {paletteResults?.families.map((family) => (
                    <button key={`f-${family.id}`} type="button" className="feat-source" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => goTo(family.href)}>
                      <span className="feat-source-index">🏠</span>
                      <span><strong>{family.name}</strong><small>Family · {family.plan} · {family.members} member(s)</small></span>
                    </button>
                  ))}
                  {paletteResults?.users.map((user) => (
                    <button key={`u-${user.id}`} type="button" className="feat-source" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => goTo(user.familyName ? '/admin/users' : user.href)}>
                      <span className="feat-source-index">👤</span>
                      <span><strong>{user.name}</strong><small>{user.email}{user.familyName ? ` · ${user.familyName}` : ''}</small></span>
                    </button>
                  ))}
                  {paletteResults?.memories.map((memory) => (
                    <button key={`m-${memory.id}`} type="button" className="feat-source" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => goTo(memory.href)}>
                      <span className="feat-source-index">📖</span>
                      <span><strong>{memory.title}</strong><small>Memory · {memory.familyName}</small></span>
                    </button>
                  ))}
                  {paletteResults?.books.map((book) => (
                    <button key={`b-${book.id}`} type="button" className="feat-source" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => goTo(book.href)}>
                      <span className="feat-source-index">📚</span>
                      <span><strong>{book.title}</strong><small>Memory book · {book.familyName} · {book.status}</small></span>
                    </button>
                  ))}
                  {paletteResults && !paletteBusy && !paletteResults.families.length && !paletteResults.users.length && !paletteResults.memories.length && !paletteResults.books.length ? (
                    <span className="feat-muted">Nothing matched “{paletteQuery}”. Try a different spelling or ask the copilot.</span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {copilotOpen ? (
          <div className="adm-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCopilotOpen(false); }}>
            <div className="adm-modal" role="dialog" aria-modal="true" aria-label="Admin copilot" style={{ maxWidth: 640 }}>
              <div className="adm-modal-head">
                <div>
                  <h2 className="adm-modal-title">Admin copilot</h2>
                  <p className="adm-modal-sub">Read-only questions about the platform — answers use a live snapshot of analytics, risk and operations data.</p>
                </div>
                <button type="button" className="adm-icon-button" onClick={() => setCopilotOpen(false)} aria-label="Close"><XIcon size={18} /></button>
              </div>
              <div className="adm-modal-body">
                <div className="feat-row" style={{ marginBottom: 10 }}>
                  {['Which families are most likely to churn?', 'Who is near their storage limit?', 'Summarise failed payments and open risks.', 'What should we focus on this week?'].map((suggestion) => (
                    <button key={suggestion} type="button" className="feat-chip is-slate" style={{ border: 0, cursor: 'pointer' }} onClick={() => { setCopilotQuestion(suggestion); void askCopilot(suggestion); }}>
                      {suggestion}
                    </button>
                  ))}
                </div>
                <form onSubmit={(event) => { event.preventDefault(); void askCopilot(); }} className="feat-row">
                  <input className="feat-input" style={{ flex: 1, minWidth: 220 }} value={copilotQuestion} onChange={(event) => setCopilotQuestion(event.target.value)} placeholder="Ask about revenue, churn, storage, moderation or operations…" />
                  <button type="submit" className="adm-button adm-button-primary" disabled={copilotBusy || !copilotQuestion.trim()}>{copilotBusy ? 'Thinking…' : 'Ask'}</button>
                </form>
                {copilotError ? <p className="feat-error" role="alert" style={{ marginTop: 10 }}>{copilotError}</p> : null}
                {copilotAnswer ? <div className="feat-answer" style={{ marginTop: 12, whiteSpace: 'pre-wrap' }}>{copilotAnswer}</div> : null}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </AdminContext.Provider>
  );
}
