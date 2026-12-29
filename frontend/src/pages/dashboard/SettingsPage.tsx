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

  useEffect(() => {
    if (!overview) return;
    setName(overview.me.name);
    setFamilyName(overview.family.name);
  }, [overview]);

  useEffect(() => {
    const next: Record<string, boolean> = { ...defaults };
    Object.keys(defaults).forEach((key) => {
      const stored = window.localStorage.getItem(key);
      if (stored !== null) next[key] = stored === 'true';
    });
    setToggles(next);
  }, []);

  useEffect(() => {
    let active = true;
    api<{ digestOptIn: boolean }>('/notifications/preferences')
      .then((payload) => {
        if (active) setDigestOptIn(payload.digestOptIn);
      })
      .catch(() => {
        // Preferences are optional; the toggle falls back to off.
      });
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

  if (!overview) return null;

  const storage = overview.storage;
  const storagePercent = storage.limitBytes > 0 ? Math.min(100, (storage.usedBytes / storage.limitBytes) * 100) : 0;
  const storageLimitLabel = formatStorageLimitMb(storage.limitMb);
  const storageBenefit =
    overview.family.plan === 'premium'
      ? 'files up to 500 MB and 10% off printed keepsakes'
      : 'files up to 20 MB, and unlimited albums, timelines, capsules and loved ones';

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="You"
        title="Settings"
        description="Your account, your family, and what reaches you. Everything here belongs to you."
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
                <h2>What reaches you</h2>
                <p>Choose the emails and notifications you would like from your family.</p>
              </div>
            </div>
            <div className="settings-toggle-list">
              <Toggle checked={toggles['storybook.notify.newMemories']} onChange={(value) => setToggle('storybook.notify.newMemories', value)} label="When someone adds a memory" />
              <Toggle checked={toggles['storybook.notify.comments']} onChange={(value) => setToggle('storybook.notify.comments', value)} label="When someone hearts or comments on my memory" />
              <Toggle checked={toggles['storybook.notify.questions']} onChange={(value) => setToggle('storybook.notify.questions', value)} label="When someone answers my question" />
              <Toggle checked={digestOptIn} onChange={(value) => void toggleDigest(value)} label="A weekly round-up of what the family added" />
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
            <LinkRow />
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

function LinkRow() {
  return (
    <span className="settings-side-link">
      <a href="/privacy">Privacy Policy</a>
      <span aria-hidden="true">·</span>
      <a href="/terms">Terms</a>
    </span>
  );
}
