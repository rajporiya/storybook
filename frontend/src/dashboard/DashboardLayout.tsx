import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import {
  api,
  clearToken,
  getToken,
  relativeTime,
  type AppNotification,
  type Memory,
  type Overview,
  type SearchResult,
} from './api';
import { DashboardContext, type ComposerPrefill } from './context';
import { MemoryComposer } from './MemoryComposer';
import { Avatar, Modal, Spinner } from './components';
import {
  ArrowRightIcon,
  BellIcon,
  BookIcon,
  CalendarIcon,
  CapsuleIcon,
  CheckIcon,
  ChevronDownIcon,
  FamilyIcon,
  HeartIcon,
  HomeIcon,
  LibraryIcon,
  LogoutIcon,
  MenuIcon,
  MessageIcon,
  PhotosIcon,
  PlusIcon,
  QuestionIcon,
  SearchIcon,
  SettingsIcon,
  SparkleIcon,
  StoriesIcon,
  TimelineIcon,
  UsersIcon,
  XIcon,
} from './icons';
import { LogoMark } from '../landing/ui';
import './dashboard.css';

type NavItem = { label: string; to: string; icon: (props: { size?: number }) => JSX.Element; badge?: number };

export function DashboardLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dataVersion, setDataVersion] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerPrefill, setComposerPrefill] = useState<ComposerPrefill>({});
  const [toastMessage, setToastMessage] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const notificationIds = useRef<Set<string>>(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [trialBlocked, setTrialBlocked] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const payload = await api<Overview>('/family/overview');
      setOverview(payload);
      setError('');
    } catch (err: any) {
      if (err?.status === 401) {
        clearToken();
        await navigate({ to: '/login', replace: true });
        return;
      }
      setError(err?.message ?? 'Could not load your family');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void refresh();
  }, [refresh, dataVersion]);

  useEffect(() => {
    const onTrialExpired = () => {
      setTrialBlocked(true);
      void refresh();
    };
    window.addEventListener('storybook-trial-expired', onTrialExpired);
    return () => window.removeEventListener('storybook-trial-expired', onTrialExpired);
  }, [refresh]);

  const loadNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    try {
      const payload = await api<{ notifications: AppNotification[]; unread: number }>('/notifications?limit=20');
      notificationIds.current = new Set(payload.notifications.map((item) => item.id));
      setNotifications(payload.notifications);
      setUnreadCount(payload.unread);
    } catch {
      // Notifications are non-critical; keep whatever we already have.
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications, dataVersion]);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const token = getToken();
    if (!token) return;

    const source = new EventSource(`/api/notifications/stream?token=${encodeURIComponent(token)}`);
    const onNotification = (event: MessageEvent) => {
      try {
        const item = JSON.parse(event.data) as AppNotification;
        if (notificationIds.current.has(item.id)) return;
        notificationIds.current.add(item.id);
        setNotifications((current) => [item, ...current].slice(0, 20));
        if (!item.read) setUnreadCount((count) => count + 1);
      } catch {
        // Ignore malformed events.
      }
    };

    source.addEventListener('notification', onNotification as EventListener);
    return () => {
      source.removeEventListener('notification', onNotification as EventListener);
      source.close();
    };
  }, []);

  const openNotification = useCallback(async (item: AppNotification) => {
    if (!item.read) {
      setNotifications((current) => current.map((note) => (note.id === item.id ? { ...note, read: true } : note)));
      setUnreadCount((count) => Math.max(0, count - 1));
      try {
        await api(`/notifications/${item.id}/read`, { method: 'POST' });
      } catch {
        // Ignore; the optimistic update stays.
      }
    }
    setNotificationsOpen(false);
    const target = new URL(item.link || '/dashboard/our-family', window.location.origin);
    const params = Object.fromEntries(target.searchParams.entries());
    if (Object.keys(params).length) {
      await navigate({ to: target.pathname, search: params as any });
    } else {
      await navigate({ to: target.pathname });
    }
  }, [navigate]);

  const markAllRead = useCallback(async () => {
    setNotifications((current) => current.map((note) => ({ ...note, read: true })));
    setUnreadCount(0);
    try {
      await api('/notifications/read-all', { method: 'POST' });
    } catch {
      // Ignore; the optimistic update stays.
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (event.key === '/' && !typing) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(''), 3800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    const label = pathname.split('/').filter(Boolean).pop() ?? 'our-family';
    const titles: Record<string, string> = {
      'our-family': 'Our Family',
      memories: 'Memories',
      photos: 'Photos',
      'loved-ones': 'Loved Ones',
      timeline: 'Timeline',
      capsules: 'Capsules',
      library: 'Library',
      questions: 'Questions',
      'memory-book': 'Memory book',
      invite: 'Invite family',
      settings: 'Settings',
      whatsapp: 'WhatsApp',
    };
    document.title = `${titles[label] ?? 'My Family'} | StoryBook`;
  }, [pathname]);

  const signOut = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // signing out locally still matters
    }
    clearToken();
    await navigate({ to: '/login', replace: true });
  }, [navigate]);

  const toast = useCallback((message: string) => setToastMessage(message), []);

  const openComposer = useCallback((prefill: ComposerPrefill = {}) => {
    setComposerPrefill(prefill);
    setComposerOpen(true);
  }, []);

  const onSaved = (memory: Memory) => {
    toast(memory.source === 'question' ? 'Your answer is saved in the family' : 'Memory added to the family');
    setDataVersion((value) => value + 1);
  };

  const navGroups = useMemo(() => {
    const myFamily: NavItem[] = [
      { label: 'Our Family', to: '/dashboard/our-family', icon: HomeIcon },
      { label: 'Memories', to: '/dashboard/memories', icon: FamilyIcon, badge: overview?.stats.memories },
      { label: 'Photos', to: '/dashboard/photos', icon: PhotosIcon },
      { label: 'Loved ones', to: '/dashboard/loved-ones', icon: HeartIcon },
      { label: 'Timelines', to: '/dashboard/timeline', icon: TimelineIcon },
      { label: 'Capsules', to: '/dashboard/capsules', icon: CapsuleIcon },
      { label: 'Library', to: '/dashboard/library', icon: LibraryIcon },
      { label: 'Questions', to: '/dashboard/questions', icon: QuestionIcon },
      { label: 'WhatsApp', to: '/dashboard/whatsapp', icon: MessageIcon },
      { label: 'Memory book', to: '/dashboard/memory-book', icon: BookIcon },
    ];
    const more: NavItem[] = [
      ...(overview?.family.role === 'Owner' || overview?.family.role === 'Admin'
        ? [{ label: 'Invite family', to: '/dashboard/invite', icon: UsersIcon }]
        : []),
      { label: 'Our Stories', to: '/stories', icon: StoriesIcon },
      { label: 'Settings', to: '/dashboard/settings', icon: SettingsIcon },
    ];
    return { myFamily, more };
  }, [overview?.stats.memories, overview?.family.role]);

  const isActive = (to: string) => pathname === to;

  if (loading && !overview) {
    return (
      <div className="dash-shell dash-shell-loading">
        <Spinner label="Opening your family library…" />
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="dash-shell dash-shell-loading">
        <div className="dash-load-error">
          <h1>We could not open your family</h1>
          <p>{error || 'Please try again.'}</p>
          <button type="button" className="dash-button dash-button-primary" onClick={() => { setLoading(true); void refresh(); }}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const mobileTabs = [
    { label: 'Home', to: '/dashboard/our-family', icon: HomeIcon },
    { label: 'Photos', to: '/dashboard/photos', icon: PhotosIcon },
    { label: 'Loved ones', to: '/dashboard/loved-ones', icon: HeartIcon },
    { label: 'You', to: '/dashboard/settings', icon: SettingsIcon },
  ];
  const trialExpired =
    (Boolean(overview.trial?.expired) || trialBlocked) && overview.family.plan !== 'premium';

  return (
    <DashboardContext.Provider
      value={{
        overview,
        loading,
        error,
        refresh,
        dataVersion,
        openComposer,
        toast,
        signOut,
      }}
    >
      <div className="dash-shell">
        <div className="dash-ambient" aria-hidden="true">
          <span className="dash-ambient-pink" />
          <span className="dash-ambient-blue" />
        </div>

        {sidebarOpen ? <button type="button" className="dash-drawer-scrim" aria-label="Close menu" onClick={() => setSidebarOpen(false)} /> : null}

        <aside className={`dash-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <div className="dash-brand-row">
            <a className="dash-brand" href="/" aria-label="StoryBook home">
              <LogoMark className="dash-brand-mark" />
              StoryBook
            </a>
            <button type="button" className="dash-icon-button dash-sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
              <XIcon size={19} />
            </button>
          </div>

          <div className="dash-family-card">
            <span className="dash-family-orb"><FamilyIcon size={19} /></span>
            <div className="dash-family-card-copy">
              <span className="dash-family-card-name">{overview.family.name}</span>
              <span className="dash-family-card-meta">
                {overview.family.plan === 'premium' ? 'Premium family' : 'Free plan'} · {overview.members.length} {overview.members.length === 1 ? 'member' : 'members'}
              </span>
            </div>
            <Link to="/dashboard/settings" className="dash-family-card-edit" aria-label="Family settings">
              <ChevronDownIcon size={16} />
            </Link>
          </div>

          <nav className="dash-nav" aria-label="My Family">
            <span className="dash-nav-label">My Family</span>
            {navGroups.myFamily.map((item) => (
              <Link key={item.to} to={item.to} className={`dash-nav-link${isActive(item.to) ? ' is-active' : ''}`}>
                <item.icon size={20} />
                <span>{item.label}</span>
                {item.badge ? <span className="dash-nav-badge">{item.badge}</span> : null}
              </Link>
            ))}
            <span className="dash-nav-label dash-nav-label-spaced">More</span>
            {navGroups.more.map((item) => (
              <Link key={item.to} to={item.to} className={`dash-nav-link${isActive(item.to) ? ' is-active' : ''}`}>
                <item.icon size={20} />
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          <div className="dash-sidebar-foot">
            <Link to="/dashboard/settings" className="dash-user-card">
              <Avatar name={overview.me.name} size={40} />
              <span className="dash-user-card-copy">
                <strong>{overview.me.name}</strong>
                <small>{overview.family.role}</small>
              </span>
            </Link>
            <button type="button" className="dash-logout" onClick={() => void signOut()} aria-label="Log out">
              <LogoutIcon size={18} />
            </button>
          </div>
        </aside>

        <div className="dash-main">
          <header className="dash-topbar">
            <div className="dash-topbar-left">
              <button type="button" className="dash-icon-button dash-menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
                <MenuIcon size={21} />
              </button>
              <button type="button" className="dash-search-trigger" onClick={() => setSearchOpen(true)}>
                <SearchIcon size={18} />
                <span>Search your family</span>
                <kbd>⌘K</kbd>
              </button>
            </div>
            <div className="dash-topbar-actions">
              <button
                type="button"
                className="dash-icon-button dash-topbar-icon"
                onClick={() => {
                  const next = !notificationsOpen;
                  setNotificationsOpen(next);
                  if (next) void loadNotifications();
                }}
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              >
                <BellIcon size={20} />
                {unreadCount > 0 ? (
                  <span className="dash-notification-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
                ) : null}
              </button>
              <button type="button" className="dash-button dash-button-primary dash-add-top" onClick={() => openComposer()}>
                <PlusIcon size={17} />
                Add memory
              </button>
              <Link to="/dashboard/settings" className="dash-topbar-avatar">
                <Avatar name={overview.me.name} size={38} />
              </Link>
            </div>

            {notificationsOpen ? (
              <>
                <button type="button" className="dash-popover-scrim" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)} />
                <div className="dash-popover dash-notifications">
                  <div className="dash-popover-head">
                    <strong>Notifications</strong>
                    {unreadCount > 0 ? (
                      <span className="dash-pill dash-pill-soft">{unreadCount} new</span>
                    ) : (
                      <span className="dash-pill dash-pill-mint">Up to date</span>
                    )}
                  </div>
                  <div className="dash-notifications-list">
                    {notificationsLoading && !notifications.length ? (
                      <div className="dash-notifications-empty">Loading notifications…</div>
                    ) : notifications.length ? (
                      notifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`dash-notification-row${item.read ? '' : ' is-unread'}`}
                          onClick={() => void openNotification(item)}
                        >
                          <span className={`dash-notification-icon${notificationIconClass(item.type)}`}>
                            {notificationIcon(item.type)}
                          </span>
                          <div>
                            <strong>{item.title}</strong>
                            {item.body ? <p>{item.body}</p> : null}
                            <small>{relativeTime(item.createdAt)}</small>
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="dash-notifications-empty">You're all caught up. New family activity will appear here.</div>
                    )}
                  </div>
                  <div className="dash-popover-foot">
                    {unreadCount > 0 ? (
                      <button type="button" className="dash-popover-action" onClick={() => void markAllRead()}>
                        <CheckIcon size={13} />
                        Mark all as read
                      </button>
                    ) : (
                      overview?.family.role === 'Owner' || overview?.family.role === 'Admin' ? (
                        <Link to="/dashboard/invite" onClick={() => setNotificationsOpen(false)}>Invite someone</Link>
                      ) : null
                    )}
                  </div>
                </div>
              </>
            ) : null}
          </header>

          <main className="dash-content">
            <Outlet />
          </main>

          <nav className="dash-mobile-nav" aria-label="Dashboard">
            {mobileTabs.slice(0, 2).map((tab) => (
              <Link key={tab.to} to={tab.to} className={`dash-mobile-tab${isActive(tab.to) ? ' is-active' : ''}`}>
                <tab.icon size={21} />
                <span>{tab.label}</span>
              </Link>
            ))}
            <button type="button" className="dash-mobile-add" onClick={() => openComposer()} aria-label="Add a memory">
              <PlusIcon size={22} />
            </button>
            {mobileTabs.slice(2).map((tab) => (
              <Link key={tab.to} to={tab.to} className={`dash-mobile-tab${isActive(tab.to) ? ' is-active' : ''}`}>
                <tab.icon size={21} />
                <span>{tab.label}</span>
              </Link>
            ))}
          </nav>
        </div>

        <MemoryComposer
          open={composerOpen}
          prefill={composerPrefill}
          onClose={() => setComposerOpen(false)}
          onSaved={onSaved}
        />

        {searchOpen ? (
          <SearchPanel
            onClose={() => setSearchOpen(false)}
            onNavigate={async (href) => {
              setSearchOpen(false);
              await navigate({ to: href });
            }}
            inputRef={searchInputRef}
            members={overview.members}
          />
        ) : null}

        {toastMessage ? (
          <div className="dash-toast" role="status">
            <span className="dash-toast-dot" />
            {toastMessage}
          </div>
        ) : null}

        {trialExpired ? (
          <Modal
            open
            onClose={() => undefined}
            title="Your 7-day free trial has ended"
            dismissible={false}
          >
            <div className="trial-gate">
              <span className="trial-gate-badge">
                <SparkleIcon size={14} />
                7-day free trial ended
              </span>
              <h3 className="trial-gate-title">Continue your family&apos;s story with Premium.</h3>
              <p className="trial-gate-lead">
                Your free 7-day trial is over, so actions are paused. You can still log in, but to add
                memories, photos, answers and more, continue to purchase Premium for your whole family.
              </p>
              <ul className="trial-gate-list">
                <li>
                  <CheckIcon size={15} />
                  Add memories, photos, videos and voice notes
                </li>
                <li>
                  <CheckIcon size={15} />
                  100 GB shared family storage
                </li>
                <li>
                  <CheckIcon size={15} />
                  One plan covers every member of {overview.family.name}
                </li>
              </ul>
              <div className="trial-gate-actions">
                <Link to="/checkout" className="dash-button dash-button-pink trial-gate-cta">
                  Continue to purchase
                  <ArrowRightIcon size={16} />
                </Link>
                <button
                  type="button"
                  className="dash-button dash-button-ghost"
                  onClick={() => void signOut()}
                >
                  Log out
                </button>
              </div>
              <p className="trial-gate-foot">
                Upgrade anytime — your family&apos;s memories stay safe.
              </p>
            </div>
          </Modal>
        ) : null}
      </div>
    </DashboardContext.Provider>
  );
}

function notificationIcon(type: AppNotification['type']) {
  switch (type) {
    case 'comment':
      return <MessageIcon size={17} />;
    case 'heart':
      return <HeartIcon size={17} filled />;
    case 'question':
      return <QuestionIcon size={17} />;
    case 'capsule_open':
      return <CapsuleIcon size={17} />;
    case 'birthday':
      return <CalendarIcon size={17} />;
    case 'book':
      return <BookIcon size={17} />;
    case 'chat':
      return <MessageIcon size={17} />;
    default:
      return <FamilyIcon size={17} />;
  }
}

function notificationIconClass(type: AppNotification['type']) {
  if (type === 'memory') return '';
  return ` dash-notification-icon-${type}`;
}

function SearchPanel({
  onClose,
  onNavigate,
  inputRef,
  members,
}: {
  onClose: () => void;
  onNavigate: (href: string) => Promise<void>;
  inputRef: React.RefObject<HTMLInputElement>;
  members: { id: string; name: string; role: string }[];
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [inputRef, onClose]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setBusy(false);
      return;
    }
    let active = true;
    setBusy(true);
    const timer = window.setTimeout(async () => {
      try {
        const payload = await api<{ results: SearchResult[] }>(`/family/search?q=${encodeURIComponent(query.trim())}`);
        if (active) setResults(payload.results);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setBusy(false);
      }
    }, 260);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="dash-search-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="dash-search-panel" role="dialog" aria-modal="true" aria-label="Search your family">
        <div className="dash-search-field">
          <SearchIcon size={20} />
          <input
            ref={inputRef}
            value={query}
            placeholder="Search memories, people, albums, capsules…"
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="button" className="dash-key-hint" onClick={onClose}>Esc</button>
        </div>
        <div className="dash-search-body">
          {!query.trim() ? (
            <div className="dash-search-hint">
              <p className="dash-search-hint-label">In your family</p>
              {members.map((member) => (
                <button key={member.id} type="button" className="dash-search-person" onClick={() => void onNavigate('/dashboard/our-family')}>
                  <Avatar name={member.name} size={34} />
                  <span>{member.name}<small>{member.role}</small></span>
                </button>
              ))}
              <p className="dash-search-tip">Try “Krishna”, “Vrindavan”, or a year.</p>
            </div>
          ) : busy ? (
            <div className="dash-search-empty">Searching…</div>
          ) : results.length ? (
            <div className="dash-search-results">
              {results.map((result, index) => (
                <button key={`${result.type}-${index}`} type="button" className="dash-search-result" onClick={() => void onNavigate(result.href)}>
                  {result.photo ? <img src={result.photo} alt="" /> : <span className="dash-search-result-icon">{result.type[0]}</span>}
                  <span>
                    <strong>{result.title}</strong>
                    <small>{result.type} · {result.subtitle}</small>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="dash-search-empty">Nothing found for “{query}”. Try a name or a place.</div>
          )}
        </div>
      </div>
    </div>
  );
}
