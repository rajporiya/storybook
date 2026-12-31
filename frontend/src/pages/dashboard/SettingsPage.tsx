import { useEffect, useState, type FormEvent } from 'react';
import { api, formatStorageBytes, formatStorageLimitMb } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { Avatar, Field, PageHeader, Toggle } from '../../dashboard/components';
import { CheckIcon, FamilyIcon, LockIcon, LogoutIcon, SparkleIcon } from '../../dashboard/icons';
import { useAppStore } from '../../store/useAppStore';

const defaults = {
  'storybook.notify.newMemories': true,
  'storybook.notify.comments': true,
  'storybook.notify.questions': true,
  'storybook.assist': true,
};

const LOCALES: Array<{ value: string; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी (Hindi)' },
  { value: 'gu', label: 'ગુજરાતી (Gujarati)' },
  { value: 'mr', label: 'मराठी (Marathi)' },
  { value: 'ta', label: 'தமிழ் (Tamil)' },
];

type Invoice = { id: string; number: string; kind: string; status: string; amount: number; currency: string; createdAt: string };
type BillingStatus = {
  plan: 'free' | 'premium';
  planStatus: string | null;
  billingCycle: string | null;
  planRenewsAt: string | null;
  couponCode: string;
  subscription: { plan: string; status: string; amount: number; currency: string; currentEnd: string; cancelAtPeriodEnd: boolean } | null;
  invoices: Invoice[];
};

function formatMoney(amount: number, currency: string) {
  const value = amount / 100;
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: value % 1 === 0 ? 0 : 2 }).format(value);
  } catch {
    return `${currency} ${value.toFixed(0)}`;
  }
}

function formatDay(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(normalized);
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

export function SettingsPage() {
  const { overview, refresh, toast, signOut } = useDashboard();
  const setStoreUser = useAppStore((state) => state.setUser);
  const [name, setName] = useState(overview?.me.name ?? '');
  const [familyName, setFamilyName] = useState(overview?.family.name ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [toggles, setToggles] = useState<Record<string, boolean>>(defaults);
  const [digestOptIn, setDigestOptIn] = useState(false);
  const [digestBusy, setDigestBusy] = useState(false);
  const [locale, setLocale] = useState(overview?.me.locale ?? 'en');

  // Security
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordErr, setPasswordErr] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');
  const [verifyLink, setVerifyLink] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [twoFaSetup, setTwoFaSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaPassword, setTwoFaPassword] = useState('');
  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [twoFaMsg, setTwoFaMsg] = useState('');
  const [sessions, setSessions] = useState<{ sid: string; device: string; ip: string; createdAt: string; lastSeenAt: string; current: boolean }[]>([]);

  // Push + data
  const [pushState, setPushState] = useState<'unknown' | 'on' | 'off' | 'unsupported'>('unknown');
  const [pushBusy, setPushBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');

  // Billing
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [billingBusy, setBillingBusy] = useState(false);

  useEffect(() => {
    if (!overview) return;
    setName(overview.me.name);
    setFamilyName(overview.family.name);
    setLocale(overview.me.locale ?? 'en');
  }, [overview]);

  useEffect(() => {
    const next: Record<string, boolean> = { ...defaults };
    Object.keys(defaults).forEach((key) => {
      const stored = window.localStorage.getItem(key);
      if (stored !== null) next[key] = stored === 'true';
    });
    setToggles(next);
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      navigator.serviceWorker.getRegistration()
        .then((registration) => registration?.pushManager.getSubscription())
        .then((subscription) => setPushState(subscription ? 'on' : 'off'))
        .catch(() => setPushState('off'));
    } else {
      setPushState('unsupported');
    }
  }, []);

  useEffect(() => {
    let active = true;
    api<{ digestOptIn: boolean; locale?: string }>('/notifications/preferences')
      .then((payload) => {
        if (!active) return;
        setDigestOptIn(payload.digestOptIn);
        if (payload.locale) setLocale(payload.locale);
      })
      .catch(() => {
        // Preferences are optional; the toggle falls back to off.
      });
    api<BillingStatus>('/payments/status')
      .then((payload) => {
        if (active) setBilling(payload);
      })
      .catch(() => undefined);
    api<{ sessions?: { sid: string; device: string; ip: string; createdAt: string; lastSeenAt: string; current: boolean }[] }>('/auth/sessions')
      .then((payload) => {
        if (active) setSessions(payload.sessions ?? []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = await api<{ name: string; familyName: string }>('/family/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim(), familyName: familyName.trim() }),
      });
      setStoreUser({ name: payload.name });
      await refresh();
      setSaved(true);
      toast('Your details are saved');
      window.setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your details');
    } finally {
      setSaving(false);
    }
  };

  const setToggle = (key: string, value: boolean) => {
    window.localStorage.setItem(key, String(value));
    setToggles((current) => ({ ...current, [key]: value }));
    toast(value ? 'Turned on' : 'Turned off');
  };

  const toggleDigest = async (value: boolean) => {
    if (digestBusy) return;
    const previous = digestOptIn;
    setDigestOptIn(value);
    setDigestBusy(true);
    try {
      const payload = await api<{ digestOptIn: boolean }>('/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ digestOptIn: value }),
      });
      setDigestOptIn(payload.digestOptIn);
      toast(value ? 'Weekly round-up on' : 'Weekly round-up off');
    } catch (err) {
      setDigestOptIn(previous);
      toast(err instanceof Error ? err.message : 'Could not update your notifications');
    } finally {
      setDigestBusy(false);
    }
  };

  const changeLocale = async (next: string) => {
    const previous = locale;
    setLocale(next);
    try {
      await api('/notifications/preferences', { method: 'PATCH', body: JSON.stringify({ locale: next }) });
      toast('Language preference saved');
    } catch (err) {
      setLocale(previous);
      toast(err instanceof Error ? err.message : 'Could not save that language');
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (passwordBusy) return;
    setPasswordBusy(true);
    setPasswordMsg('');
    setPasswordErr('');
    try {
      const payload = await api<{ token?: string; message?: string }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (payload.token) window.localStorage.setItem('storybook.token', payload.token);
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMsg('Password changed. Other devices have been signed out.');
    } catch (err) {
      setPasswordErr(err instanceof Error ? err.message : 'Could not change your password');
    } finally {
      setPasswordBusy(false);
    }
  };

  const resendVerification = async () => {
    setVerifyBusy(true);
    setVerifyMsg('');
    setVerifyLink('');
    try {
      const payload = await api<{ sent: boolean; alreadyVerified?: boolean; verifyUrl?: string }>('/auth/verify-email/resend', { method: 'POST' });
      if (payload.alreadyVerified) setVerifyMsg('Your email is already verified.');
      else if (payload.sent) setVerifyMsg('Verification email sent — check your inbox.');
      else if (payload.verifyUrl) {
        setVerifyMsg('Email sending is not configured on this server. Use this development link:');
        setVerifyLink(payload.verifyUrl);
      } else setVerifyMsg('Verification email could not be sent right now.');
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : 'Could not send the verification email');
    } finally {
      setVerifyBusy(false);
    }
  };

  const startTwoFa = async () => {
    setTwoFaBusy(true);
    setTwoFaMsg('');
    try {
      const payload = await api<{ secret: string; qr: string }>('/auth/2fa/setup', { method: 'POST' });
      setTwoFaSetup(payload);
    } catch (err) {
      setTwoFaMsg(err instanceof Error ? err.message : 'Could not start two-factor setup');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const enableTwoFa = async (event: FormEvent) => {
    event.preventDefault();
    setTwoFaBusy(true);
    setTwoFaMsg('');
    try {
      await api('/auth/2fa/enable', { method: 'POST', body: JSON.stringify({ code: twoFaCode.trim() }) });
      setTwoFaSetup(null);
      setTwoFaCode('');
      setTwoFaMsg('Two-factor authentication is on.');
      await refresh();
    } catch (err) {
      setTwoFaMsg(err instanceof Error ? err.message : 'Could not turn on two-factor authentication');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const disableTwoFa = async (event: FormEvent) => {
    event.preventDefault();
    setTwoFaBusy(true);
    setTwoFaMsg('');
    try {
      await api('/auth/2fa/disable', { method: 'POST', body: JSON.stringify({ password: twoFaPassword }) });
      setTwoFaPassword('');
      setTwoFaMsg('Two-factor authentication is off.');
      await refresh();
    } catch (err) {
      setTwoFaMsg(err instanceof Error ? err.message : 'Could not turn off two-factor authentication');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const logoutOtherDevices = async () => {
    try {
      await api('/auth/logout-all', { method: 'POST' });
      toast('All other sessions signed out — please sign in again');
      await signOut();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not sign out other sessions');
    }
  };

  const togglePush = async () => {
    if (pushBusy || pushState === 'unsupported') return;
    setPushBusy(true);
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      if (pushState === 'on') {
        const existing = await registration.pushManager.getSubscription();
        if (existing) {
          await api('/notifications/push/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: existing.endpoint }) });
          await existing.unsubscribe();
        }
        setPushState('off');
        toast('Push notifications turned off');
      } else {
        if (Notification.permission === 'denied') {
          toast('Notifications are blocked in your browser settings');
          return;
        }
        if (Notification.permission !== 'granted') {
          const permission = await Notification.requestPermission();
          if (permission !== 'granted') {
            toast('Notification permission was not granted');
            return;
          }
        }
        const payload = await api<{ key: string }>('/notifications/push/key');
        const subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(payload.key),
        });
        const json = subscription.toJSON();
        await api('/notifications/push/subscribe', {
          method: 'POST',
          body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
        });
        setPushState('on');
        toast('Push notifications are on for this device');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not change push notifications');
    } finally {
      setPushBusy(false);
    }
  };

  const exportArchive = async () => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      const token = window.localStorage.getItem('storybook.token');
      const response = await fetch('/api/family/export', { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? 'Could not export your archive');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'storybook-family-export.zip';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Your family archive is downloading');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not export your archive');
    } finally {
      setExportBusy(false);
    }
  };

  const deleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (!deleteConfirm || !deletePassword || deleteBusy) return;
    if (!window.confirm('Delete your account? This cannot be undone. If you are the last member, the whole family library is deleted.')) return;
    setDeleteBusy(true);
    setDeleteErr('');
    try {
      await api('/family/account', { method: 'DELETE', body: JSON.stringify({ password: deletePassword }) });
      toast('Your account has been deleted');
      await signOut();
    } catch (err) {
      setDeleteErr(err instanceof Error ? err.message : 'Could not delete your account');
    } finally {
      setDeleteBusy(false);
    }
  };

  const cancelSubscription = async () => {
    if (billingBusy) return;
    if (!window.confirm('Cancel the Premium subscription at the end of the current billing period?')) return;
    setBillingBusy(true);
    try {
      const payload = await api<{ message?: string }>('/payments/cancel', { method: 'POST' });
      toast(payload.message ?? 'Subscription cancelled');
      setBilling(await api<BillingStatus>('/payments/status'));
      await refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not cancel the subscription');
    } finally {
      setBillingBusy(false);
    }
  };

  if (!overview) return null;

  const storage = overview.storage;
  const storagePercent = storage.limitBytes > 0 ? Math.min(100, (storage.usedBytes / storage.limitBytes) * 100) : 0;
  const storageLimitLabel = formatStorageLimitMb(storage.limitMb);
  const storageBenefit =
    overview.family.plan === 'premium'
      ? 'files up to 500 MB and 10% off printed keepsakes'
      : 'files up to 20 MB, and unlimited albums, timelines, capsules and loved ones';
  const emailVerified = Boolean(overview.me.emailVerified);
  const twoFactorOn = Boolean(overview.me.twoFactorEnabled);

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="You"
        title="Settings"
        description="Your account, your family, security and billing. Everything here belongs to you."
      />

      <div className="settings-layout">
        <div className="settings-main">
          <section className="settings-card">
            <div className="settings-card-head">
              <div>
                <h2>Your profile</h2>
                <p>Your name is shown next to every memory you add.</p>
              </div>
              <Avatar name={overview.me.name} size={54} />
            </div>
            <form className="dash-form" onSubmit={saveProfile}>
              <div className="dash-form-row">
                <Field label="Your name">
                  <input className="dash-input" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} minLength={2} required />
                </Field>
                <Field label="Email" hint="The same email works in the StoryBook app.">
                  <input className="dash-input" value={overview.me.email} readOnly disabled />
                </Field>
              </div>
              <Field label="Family library name">
                <input className="dash-input" value={familyName} onChange={(event) => setFamilyName(event.target.value)} maxLength={80} minLength={2} required />
              </Field>
              {error ? <p className="dash-form-error" role="alert">{error}</p> : null}
              <div className="settings-save-row">
                <button type="submit" className="dash-button dash-button-primary" disabled={saving}>
                  {saved ? <><CheckIcon size={16} /> Saved</> : saving ? 'Saving…' : 'Save changes'}
                </button>
                <span className="dash-field-hint">Changes are visible to everyone in {overview.family.name}.</span>
              </div>
            </form>
          </section>

          <section className="settings-card">
            <div className="settings-card-head">
              <div>
                <h2>Security</h2>
                <p>Protect your account and the family’s private library.</p>
              </div>
              <LockIcon size={22} />
            </div>
            <div className="feat-stack">
              <div className="feat-version-box feat-stack">
                <strong>Devices signed in to your account</strong>
                {sessions.length ? sessions.map((session) => (
                  <div key={session.sid} className="feat-row" style={{ justifyContent: 'space-between', fontSize: 12.5 }}>
                    <span>
                      <strong>{session.device.slice(0, 70)}</strong>{session.current ? ' · this device' : ''}
                      <br /><span className="feat-muted">{session.ip || '—'} · last seen {formatDay(session.lastSeenAt)}</span>
                    </span>
                    {!session.current ? (
                      <button
                        type="button"
                        className="feat-btn feat-btn-sm feat-btn-ghost"
                        onClick={async () => {
                          try {
                            await api(`/auth/sessions/${encodeURIComponent(session.sid)}`, { method: 'DELETE' });
                            setSessions((current) => current.filter((item) => item.sid !== session.sid));
                            toast('That device has been signed out');
                          } catch (err) {
                            toast(err instanceof Error ? err.message : 'Could not sign out that device');
                          }
                        }}
                      >
                        Sign out device
                      </button>
                    ) : null}
                  </div>
                )) : <span className="feat-muted">No active device sessions recorded yet.</span>}
              </div>

              <div className="feat-version-box feat-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <strong>Email address</strong>
                  <p className="feat-muted" style={{ margin: '2px 0 0' }}>
                    {overview.me.email} · {emailVerified ? <span className="feat-chip is-green">Verified</span> : <span className="feat-chip is-amber">Not verified yet</span>}
                  </p>
                </div>
                {!emailVerified ? (
                  <button type="button" className="feat-btn feat-btn-sm" onClick={() => void resendVerification()} disabled={verifyBusy}>
                    {verifyBusy ? 'Sending…' : 'Send verification email'}
                  </button>
                ) : null}
              </div>
              {verifyMsg ? (
                <p className="feat-muted" style={{ margin: 0 }}>
                  {verifyMsg} {verifyLink ? <a href={verifyLink} style={{ color: '#4f46e5', fontWeight: 700 }}>Open verification link</a> : null}
                </p>
              ) : null}

              <form className="feat-version-box feat-stack" onSubmit={changePassword}>
                <strong>Change password</strong>
                <div className="dash-form-row">
                  <label className="feat-label">Current password<input className="feat-input" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required /></label>
                  <label className="feat-label">New password<input className="feat-input" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" minLength={8} required /></label>
                </div>
                {passwordErr ? <p className="feat-error" role="alert">{passwordErr}</p> : null}
                {passwordMsg ? <p className="feat-ok" role="status">{passwordMsg}</p> : null}
                <div className="feat-row">
                  <button type="submit" className="feat-btn feat-btn-sm feat-btn-primary" disabled={passwordBusy}>{passwordBusy ? 'Updating…' : 'Update password'}</button>
                  <button type="button" className="feat-btn feat-btn-sm feat-btn-ghost" onClick={() => void logoutOtherDevices()}>Log out all devices</button>
                </div>
              </form>

              <div className="feat-version-box feat-stack">
                <div className="feat-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <strong>Two-factor authentication</strong>
                    <p className="feat-muted" style={{ margin: '2px 0 0' }}>Six-digit codes from an authenticator app (Google Authenticator, Authy, 1Password…).</p>
                  </div>
                  <span className={`feat-chip ${twoFactorOn ? 'is-green' : 'is-slate'}`}>{twoFactorOn ? 'On' : 'Off'}</span>
                </div>
                {twoFactorOn ? (
                  <form className="feat-row" onSubmit={disableTwoFa}>
                    <input className="feat-input" style={{ maxWidth: 220 }} type="password" placeholder="Your password to disable" value={twoFaPassword} onChange={(event) => setTwoFaPassword(event.target.value)} required />
                    <button type="submit" className="feat-btn feat-btn-sm feat-btn-danger" disabled={twoFaBusy}>Turn off 2FA</button>
                  </form>
                ) : twoFaSetup ? (
                  <form className="feat-stack" onSubmit={enableTwoFa}>
                    <div className="feat-row" style={{ alignItems: 'flex-start' }}>
                      <img className="feat-qr feat-qr-sm" src={twoFaSetup.qr} alt="Authenticator QR code" />
                      <div className="feat-stack" style={{ flex: 1, minWidth: 200 }}>
                        <p className="feat-muted" style={{ margin: 0 }}>Scan this QR with your authenticator app, or enter the setup key manually:</p>
                        <code style={{ fontSize: 12, wordBreak: 'break-all', background: '#f1f5f9', padding: '6px 8px', borderRadius: 8 }}>{twoFaSetup.secret}</code>
                        <div className="feat-row">
                          <input className="feat-input" style={{ maxWidth: 160 }} inputMode="numeric" placeholder="6-digit code" value={twoFaCode} onChange={(event) => setTwoFaCode(event.target.value)} maxLength={6} required />
                          <button type="submit" className="feat-btn feat-btn-sm feat-btn-primary" disabled={twoFaBusy}>{twoFaBusy ? 'Checking…' : 'Turn on 2FA'}</button>
                        </div>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="feat-row">
                    <button type="button" className="feat-btn feat-btn-sm" onClick={() => void startTwoFa()} disabled={twoFaBusy}>{twoFaBusy ? 'Preparing…' : 'Set up 2FA'}</button>
                  </div>
                )}
                {twoFaMsg ? <p className="feat-muted" style={{ margin: 0 }}>{twoFaMsg}</p> : null}
              </div>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-head">
              <div>
                <h2>What reaches you</h2>
                <p>Choose the emails and notifications you would like from your family.</p>
              </div>
            </div>
            <div className="settings-toggle-list">
              <Toggle checked={toggles['storybook.notify.newMemories']} onChange={(value) => setToggle('storybook.notify.newMemories', value)} label="When someone adds a memory" />
              <Toggle checked={toggles['storybook.notify.comments']} onChange={(value) => setToggle('storybook.notify.comments', value)} label="When someone hearts or comments on my memory" />
              <Toggle checked={toggles['storybook.notify.questions']} onChange={(value) => setToggle('storybook.notify.questions', value)} label="When someone answers my question" />
              <Toggle checked={digestOptIn} onChange={(value) => void toggleDigest(value)} label="A weekly round-up of what the family added" />
              <Toggle
                checked={pushState === 'on'}
                onChange={() => void togglePush()}
                label={pushState === 'unsupported' ? 'Push notifications (not supported in this browser)' : pushBusy ? 'Updating push notifications…' : 'Push notifications on this device'}
              />
            </div>
            <div className="feat-row" style={{ marginTop: 14 }}>
              <label className="feat-label" style={{ maxWidth: 240 }}>
                Language preference
                <select className="feat-input" value={locale} onChange={(event) => void changeLocale(event.target.value)}>
                  {LOCALES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              <p className="feat-muted" style={{ margin: 0, flex: 1, minWidth: 200 }}>
                Used for translated memories, captions and interface strings as translations roll out.
              </p>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-head">
              <div>
                <span className="settings-card-kicker"><SparkleIcon size={15} /> AI Story Assistant</span>
                <h2>Help with the words</h2>
                <p>Improve a draft, get follow-up questions, or turn the family’s answers into a keepsake chapter. Nothing changes until you choose it.</p>
              </div>
              <span className="settings-assist-orb"><SparkleIcon size={22} /></span>
            </div>
            <Toggle checked={toggles['storybook.assist']} onChange={(value) => setToggle('storybook.assist', value)} label="Show AI writing help in the composer" />
          </section>

          <section className="settings-card">
            <div className="settings-card-head">
              <div>
                <h2>Billing & invoices</h2>
                <p>Your plan, renewal date and every payment receipt.</p>
              </div>
            </div>
            {billing ? (
              <div className="feat-stack">
                <dl className="feat-kv">
                  <dt>Plan</dt>
                  <dd>
                    {billing.plan === 'premium' ? 'Premium' : 'Free'}
                    {billing.billingCycle ? ` · ${billing.billingCycle}` : ''}
                    {billing.planStatus ? ` · ${billing.planStatus}` : ''}
                    {billing.couponCode ? ` · code ${billing.couponCode}` : ''}
                  </dd>
                  {billing.subscription ? (
                    <>
                      <dt>Renews</dt>
                      <dd>{formatDay(billing.subscription.currentEnd)}{billing.subscription.cancelAtPeriodEnd ? ' (cancelled — Premium ends then)' : ''}</dd>
                      <dt>Subscription</dt>
                      <dd>{formatMoney(billing.subscription.amount, billing.subscription.currency)} · {billing.subscription.status}</dd>
                    </>
                  ) : billing.planRenewsAt ? (
                    <>
                      <dt>Renews</dt>
                      <dd>{formatDay(billing.planRenewsAt)}</dd>
                    </>
                  ) : (
                    <>
                      <dt>Expiry</dt>
                      <dd>Lifetime access — no renewal needed</dd>
                    </>
                  )}
                </dl>
                {billing.subscription && !billing.subscription.cancelAtPeriodEnd ? (
                  <div className="feat-row">
                    <button type="button" className="feat-btn feat-btn-sm feat-btn-danger" onClick={() => void cancelSubscription()} disabled={billingBusy}>
                      {billingBusy ? 'Cancelling…' : 'Cancel subscription at period end'}
                    </button>
                  </div>
                ) : null}
                {billing.invoices.length ? (
                  <table className="feat-table">
                    <thead><tr><th>Invoice</th><th>Type</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                    <tbody>
                      {billing.invoices.map((invoice) => (
                        <tr key={invoice.id}>
                          <td><strong>{invoice.number}</strong></td>
                          <td style={{ textTransform: 'capitalize' }}>{invoice.kind}</td>
                          <td>{formatMoney(invoice.amount, invoice.currency)}</td>
                          <td>{invoice.status}</td>
                          <td>{formatDay(invoice.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="feat-muted" style={{ margin: 0 }}>No invoices yet.</p>
                )}
              </div>
            ) : (
              <p className="feat-muted">Loading billing details…</p>
            )}
          </section>

          <section className="settings-card">
            <div className="settings-card-head">
              <div>
                <h2>Data & privacy</h2>
                <p>Download everything your family keeps here, or close your account.</p>
              </div>
            </div>
            <div className="feat-stack">
              <div className="feat-version-box feat-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <strong>Export your family archive</strong>
                  <p className="feat-muted" style={{ margin: '2px 0 0' }}>Memories, voice notes, loved ones, timelines, questions and media files in a ZIP.</p>
                </div>
                <button type="button" className="feat-btn feat-btn-sm" onClick={() => void exportArchive()} disabled={exportBusy}>
                  {exportBusy ? 'Preparing ZIP…' : 'Download export'}
                </button>
              </div>
              <form className="feat-version-box feat-stack" onSubmit={deleteAccount}>
                <strong style={{ color: '#be123c' }}>Delete my account</strong>
                <p className="feat-muted" style={{ margin: 0 }}>
                  If you are the family head and others remain, ownership passes to the next member. If you are the last member, the entire family library is permanently deleted.
                </p>
                <div className="feat-row">
                  <input className="feat-input" style={{ maxWidth: 220 }} type="password" placeholder="Confirm your password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} autoComplete="current-password" />
                  <label className="feat-check"><input type="checkbox" checked={deleteConfirm} onChange={(event) => setDeleteConfirm(event.target.checked)} /> I understand</label>
                  <button type="submit" className="feat-btn feat-btn-sm feat-btn-danger" disabled={!deleteConfirm || !deletePassword || deleteBusy}>
                    {deleteBusy ? 'Deleting…' : 'Delete account'}
                  </button>
                </div>
                {deleteErr ? <p className="feat-error" role="alert">{deleteErr}</p> : null}
              </form>
            </div>
          </section>

          <section className="settings-card settings-danger">
            <div>
              <h2>Session</h2>
              <p>Sign out of StoryBook on this device. Your family library stays exactly as it is.</p>
            </div>
            <button type="button" className="dash-button dash-button-ghost" onClick={() => void signOut()}>
              <LogoutIcon size={16} />
              Log out
            </button>
          </section>
        </div>

        <aside className="settings-side">
          <section className="settings-plan-card">
            <span className="dash-eyebrow"><span className="dash-dot dash-dot-mint" />Your plan</span>
            <h2>{overview.family.plan === 'premium' ? 'Premium' : 'Free'}</h2>
            <p>{`${storageLimitLabel} shared by the whole family, ${storageBenefit}.`}</p>
            <div
              className="settings-plan-meter"
              role="progressbar"
              aria-label="Family storage used"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(storagePercent)}
            >
              <span style={{ width: `${Math.max(storagePercent > 0 ? 2 : 0, storagePercent)}%` }} />
            </div>
            <div className="settings-plan-labels">
              <span>{formatStorageBytes(storage.usedBytes)} used</span>
              <span>{storageLimitLabel}</span>
            </div>
            {storage.customLimit ? (
              <p className="settings-plan-note">An administrator increased your family’s storage limit.</p>
            ) : null}
            <a
              className="dash-button dash-button-ghost settings-plan-button"
              href={overview.family.plan === 'premium' ? '/pricing' : '/checkout'}
            >
              <FamilyIcon size={16} />
              {overview.family.plan === 'premium' ? 'See plans' : 'Upgrade to Premium'}
            </a>
          </section>

          <section className="settings-side-card">
            <span className="dash-eyebrow"><span className="dash-dot dash-dot-pink" />Private by design</span>
            <h3>Only your family can see this.</h3>
            <p>Nothing in My Family becomes public unless someone chooses to publish it as a story on Our Stories.</p>
            <span className="settings-side-link">
              <a href="/privacy">Privacy Policy</a>
              <span aria-hidden="true">·</span>
              <a href="/terms">Terms</a>
            </span>
          </section>

          <section className="settings-side-card settings-side-lock">
            <LockIcon size={20} />
            <div>
              <h3>Your photos stay yours</h3>
              <p>You keep ownership of everything you upload. StoryBook holds only the licence it needs to run the library.</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
