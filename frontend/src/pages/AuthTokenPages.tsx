import { useEffect, useState, type FormEvent } from 'react';
import { LogoMark } from '../landing/ui';
import './login.css';

function tokenFromUrl() {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('token') ?? '';
}

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="auth-page">
      <div className="auth-row auth-login" style={{ minHeight: '100vh' }}>
        <div className="auth-glow auth-glow-pink" aria-hidden="true" />
        <div className="auth-glow auth-glow-blue" aria-hidden="true" />
        <div className="auth-form-col">
          <div className="auth-logo-row">
            <a className="auth-logo" aria-label="StoryBook home" href="/">
              <LogoMark className="auth-logo-mark" />
              StoryBook
            </a>
          </div>
          <main className="auth-form-middle auth-form-middle--form">
            <div className="auth-form-box">
              <h1 className="auth-title" style={{ fontSize: 30 }}>{title}</h1>
              {children}
            </div>
          </main>
          <div className="auth-footnote">© {new Date().getFullYear()} StoryBook</div>
        </div>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const token = tokenFromUrl();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    document.title = 'Reset password · StoryBook';
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (password.length < 8) return setError('Choose a password with at least 8 characters.');
    if (password !== confirm) return setError('The two passwords do not match.');
    setBusy(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const payload = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not reset your password.');
      setDone(payload?.message ?? 'Your password has been changed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset your password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Choose a new password.">
      {!token ? (
        <>
          <p className="auth-intro">This reset link is incomplete. Ask for a new link from the sign-in page.</p>
          <p className="auth-switch"><a className="auth-tap-link" href="/login">Back to sign in</a></p>
        </>
      ) : done ? (
        <>
          <p className="auth-intro">{done}</p>
          <p className="auth-switch"><a className="auth-tap-link" href="/login">Sign in with your new password</a></p>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <p className="auth-intro">Reset links work once and expire after 30 minutes.</p>
          <label className="auth-label" htmlFor="reset-password">New password</label>
          <input id="reset-password" type="password" className="auth-input" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} required />
          <label className="auth-label" htmlFor="reset-confirm" style={{ marginTop: 12 }}>Confirm password</label>
          <input id="reset-confirm" type="password" className="auth-input" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" minLength={8} required />
          {error ? <p className="auth-notice auth-notice-error" role="alert">{error}</p> : null}
          <button type="submit" className="auth-submit" disabled={busy} style={{ marginTop: 16 }}>
            <span>{busy ? 'Saving…' : 'Reset password'}</span>
            <span className="auth-submit-tile" aria-hidden="true">→</span>
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const token = tokenFromUrl();
  const [state, setState] = useState<'verifying' | 'done' | 'error'>(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(token ? '' : 'This verification link is incomplete.');

  useEffect(() => {
    document.title = 'Verify email · StoryBook';
    if (!token) return;
    let active = true;
    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        if (!response.ok) throw new Error(payload?.error ?? 'Could not verify that email link.');
        if (active) setState('done');
      })
      .catch((err) => {
        if (active) {
          setState('error');
          setMessage(err instanceof Error ? err.message : 'Could not verify that email link.');
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <AuthShell title={state === 'done' ? 'Your email is verified.' : state === 'error' ? 'We couldn’t verify that link.' : 'Verifying your email…'}>
      <p className="auth-intro">
        {state === 'done' ? 'Thank you — family updates and account recovery will now reach this address.' : message || 'One moment…'}
      </p>
      <p className="auth-switch">
        <a className="auth-tap-link" href="/login">Continue to sign in</a>
      </p>
    </AuthShell>
  );
}
