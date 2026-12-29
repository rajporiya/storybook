import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { LogoMark } from '../landing/ui';
import {
  ChevronDownIcon,
  LogoutIcon,
  MenuIcon,
  SettingsIcon,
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
      </div>
    </AdminContext.Provider>
  );
}
