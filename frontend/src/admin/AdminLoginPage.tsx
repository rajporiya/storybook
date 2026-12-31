import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { LogoMark } from '../landing/ui';
import { ArrowRightIcon, CheckIcon, LockIcon } from '../dashboard/icons';
import { adminApi, clearAdminToken, getAdminToken, setAdminToken, type AdminProfile } from './adminApi';
import './admin.css';

const points = [
  'Every family and member in one place',
  'Full control over memories, photos and stories',
  'Create, edit and remove content across the platform',
];

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(() => Boolean(getAdminToken()));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [twoFactorRequired, setTwoFactorRequired] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  useEffect(() => {
    document.title = 'Admin sign in | StoryBook';
    if (!getAdminToken()) {
      setChecking(false);
      return;
    }
    let active = true;
    adminApi<{ admin: AdminProfile }>('/me')
      .then(() => {
        if (active) void navigate({ to: '/admin', replace: true });
      })
      .catch(() => {
        clearAdminToken();
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = await adminApi<{ token?: string; admin?: AdminProfile; twoFactorRequired?: boolean }>('/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password, ...(twoFactorRequired ? { twoFactorCode: twoFactorCode.trim() } : {}) }),
      });
      if (payload.twoFactorRequired || !payload.token) {
        setTwoFactorRequired(true);
        setError('');
        return;
      }
      setAdminToken(payload.token);
      await navigate({ to: '/admin', replace: true });
    } catch (err: any) {
      setError(err?.message ?? 'Could not sign in. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <div className="adm-boot">
        <div className="adm-boot-logo">
          <LogoMark className="adm-boot-mark" />
        </div>
        <span className="adm-spinner" />
        <p>Checking your administrator session…</p>
      </div>
    );
  }

  return (
    <div className="adm-login">
      <section className="adm-login-brand">
        <div className="adm-login-brand-top">
          <a className="adm-login-logo" href="/">
            <span className="adm-login-logo-tile">
              <LogoMark />
            </span>
            <span>StoryBook</span>
            <span className="adm-login-logo-badge">Admin</span>
          </a>
        </div>

        <div className="adm-login-brand-copy">
          <span className="adm-login-kicker">
            <span className="adm-login-kicker-dot" />
            Private administration
          </span>
          <h1>One control room for every family.</h1>
          <p>Manage accounts, families and every memory your community has trusted you with.</p>
          <ul className="adm-login-points">
            {points.map((point) => (
              <li key={point}>
                <span><CheckIcon size={13} /></span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="adm-login-brand-foot">
          <LockIcon size={14} />
          Authorised staff only · Session expires after 12 hours
        </div>
      </section>

      <section className="adm-login-panel">
        <a className="adm-login-back" href="/">
          ← Back to the public site
        </a>

        <div className="adm-login-form-wrap">
          <span className="adm-login-kicker adm-login-kicker-dark">
            <span className="adm-login-kicker-dot" />
            Administrator access
          </span>
          <h2 className="adm-login-title">Sign in to the admin panel.</h2>
          <p className="adm-login-sub">
            Use the separate administrator credentials configured on the server. Family accounts cannot open this area.
          </p>

          <form className="adm-login-form" onSubmit={submit}>
            {error ? <div className="adm-login-error">{error}</div> : null}
            <label className="adm-field">
              <span className="adm-label">Administrator email</span>
              <input
                className="adm-input"
                type="email"
                autoComplete="username"
                placeholder="admin@zippix.local"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label className="adm-field">
              <span className="adm-label">Password</span>
              <span className="adm-pw-wrap">
                <input
                  className="adm-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your administrator password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button type="button" className="adm-pw-toggle" onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </span>
            </label>
            {twoFactorRequired ? (
              <label className="adm-field">
                <span className="adm-label">Authenticator code</span>
                <input
                  className="adm-input"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit code"
                  autoComplete="one-time-code"
                  value={twoFactorCode}
                  onChange={(event) => setTwoFactorCode(event.target.value)}
                  required
                />
              </label>
            ) : null}
            <button type="submit" className="adm-login-submit" disabled={busy}>
              <span>{busy ? 'Signing in…' : twoFactorRequired ? 'Verify code' : 'Open admin dashboard'}</span>
              <ArrowRightIcon size={18} />
            </button>
          </form>

          <p className="adm-login-note">
            Admin access is separate from the StoryBook app. If you need access, ask the platform owner to update
            <code> ADMIN_EMAIL </code> and <code> ADMIN_PASSWORD </code> in the server environment.
          </p>
        </div>

        <div className="adm-login-panel-foot">© {new Date().getFullYear()} StoryBook · Platform administration</div>
      </section>
    </div>
  );
}
