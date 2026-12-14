import { useState, type FormEvent } from 'react';
import { api, formatDate } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { Avatar, PageHeader } from '../../dashboard/components';
import { CheckIcon, CopyIcon, FamilyIcon, LinkIcon, UsersIcon } from '../../dashboard/icons';

export function InvitePage() {
  const { overview, refresh, toast } = useDashboard();
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<{ name: string; email: string; password: string; emailSent: boolean } | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');

  if (!overview) return null;

  const inviteLink = `${window.location.origin}/signup?family=${overview.family.inviteCode}`;
  const canAddMembers = overview.family.role === 'Owner' || overview.family.role === 'Admin';

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast('Invite link copied');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast(`Family code: ${overview.family.inviteCode}`);
    }
  };

  const suggestPassword = () => {
    const words = ['Maple', 'Willow', 'Sunny', 'River', 'Clover', 'Amber', 'Cedar', 'Harbor', 'Meadow', 'Silver'];
    const word = words[Math.floor(Math.random() * words.length)];
    const symbols = '!@#$%&*';
    const symbol = symbols[Math.floor(Math.random() * symbols.length)];
    const digits = Math.floor(1000 + Math.random() * 9000);
    setPassword(`${word}${symbol}${digits}`);
  };

  const addMember = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) return;
    setAdding(true);
    try {
      const payload = await api<{
        emailSent: boolean;
        email: string;
        password: string;
        member: { name: string };
        message: string;
      }>('/family/members/add', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim() || email.trim().split('@')[0],
          email: email.trim(),
          password,
        }),
      });
      setAdded({
        name: payload.member.name,
        email: payload.email,
        password: payload.password,
        emailSent: payload.emailSent,
      });
      setName('');
      setEmail('');
      setPassword('');
      toast(payload.message);
      await refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add that family member');
    } finally {
      setAdding(false);
    }
  };

  const join = async (event: FormEvent) => {
    event.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    setJoinError('');
    try {
      const payload = await api<{ family: { name: string } }>('/family/join', {
        method: 'POST',
        body: JSON.stringify({ code: joinCode.trim() }),
      });
      setJoinCode('');
      toast(`You joined ${payload.family.name}`);
      await refresh();
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Could not join that family');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="dash-page">
      <PageHeader
        eyebrow="My Family"
        title="Invite family"
        description="There is no limit on family members. Everyone in the family sees everything kept here, and only the person who adds something can delete it."
      />

      <div className="invite-layout">
        <section className="invite-main-card">
          <span className="dash-eyebrow"><span className="dash-dot dash-dot-pink" />One code, everyone in</span>
          <h2>Bring the family into the library.</h2>
          <p>
            Send the link in a message, or read out the code. Whoever joins with it becomes part of {overview.family.name} straight away.
          </p>

          <div className="invite-code-display">
            <span className="invite-code-label">Family code</span>
            <strong>{overview.family.inviteCode}</strong>
            <button type="button" className="invite-copy-code" onClick={() => void copy(overview.family.inviteCode)}>
              {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
              Copy code
            </button>
          </div>

          <div className="invite-link-row">
            <span className="invite-link-value">{inviteLink}</span>
            <button type="button" className="dash-button dash-button-primary" onClick={() => void copy(inviteLink)}>
              <LinkIcon size={16} />
              Copy invite link
            </button>
          </div>

          <div className="invite-divider"><span>or add them with a login</span></div>

          {canAddMembers ? (
            <>
              <form className="invite-add-form" onSubmit={addMember}>
                <label className="dash-field">
                  <span className="dash-field-label">Their name</span>
                  <input
                    className="dash-input"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g. Clara"
                    autoComplete="off"
                  />
                </label>
                <label className="dash-field">
                  <span className="dash-field-label">Their email</span>
                  <input
                    className="dash-input"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="e.g. clara@family.com"
                    required
                  />
                </label>
                <label className="dash-field">
                  <span className="dash-field-label">
                    Password
                    <button type="button" className="invite-suggest-password" onClick={suggestPassword}>
                      Suggest
                    </button>
                  </span>
                  <input
                    className="dash-input"
                    type="text"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    minLength={8}
                    required
                    autoComplete="new-password"
                  />
                </label>
                <button type="submit" className="dash-button dash-button-ghost invite-add-submit" disabled={adding}>
                  {adding ? 'Adding…' : 'Add member'}
                </button>
              </form>
              <p className="dash-field-hint">
                We create their account straight away and email them these login details. When they sign in, they are already part of {overview.family.name}.
              </p>
              {added ? (
                <div className="invite-added-note">
                  <p className="invite-sent-note">
                    <CheckIcon size={15} />{' '}
                    {added.emailSent
                      ? `Login details emailed to ${added.email}`
                      : `${added.name} is now in the family — email not sent`}
                  </p>
                  <p className="invite-credentials-note">
                    Sign in at <strong>{window.location.origin}/login</strong> with <strong>{added.email}</strong> and password{' '}
                    <strong>{added.password}</strong>.
                    {added.emailSent ? ' The same details are in their inbox.' : ' Share these details with them directly.'}
                  </p>
                </div>
              ) : null}
            </>
          ) : (
            <p className="dash-field-hint">
              Only the family head or an admin can add a member with a login. Share the invite link or code above instead.
            </p>
          )}
        </section>

        <aside className="invite-side">
          <section className="invite-members-card">
            <div className="invite-members-head">
              <span className="dash-eyebrow"><span className="dash-dot dash-dot-mint" />Everyone here</span>
              <span className="dash-pill dash-pill-soft">{overview.members.length}</span>
            </div>
            <div className="invite-member-list">
              {overview.members.map((member) => (
                <div className="invite-member" key={member.id}>
                  <Avatar name={member.name} size={40} />
                  <span className="invite-member-copy">
                    <strong>{member.name}{member.id === overview.me.id ? ' (you)' : ''}</strong>
                    <small>{member.email || 'Invited family member'}</small>
                  </span>
                  <span className={`dash-pill ${member.role === 'Owner' ? 'dash-pill-warm' : 'dash-pill-soft'}`}>{member.role}</span>
                </div>
              ))}
            </div>
            {overview.members.length === 1 ? (
              <p className="invite-empty-note">It’s just you so far. Share the code and the first story will not be the only one for long.</p>
            ) : null}
            <div className="invite-member-dates">
              <small>Family created {formatDate(overview.family.createdAt)}</small>
              <small>{overview.family.plan === 'premium' ? 'Premium plan' : 'Free plan · 1 GB shared'}</small>
            </div>
          </section>

          <section className="invite-roles-card">
            <span className="dash-eyebrow"><span className="dash-dot dash-dot-blue" />How the roles work</span>
            <ul>
              <li><span className="invite-role-dot" style={{ background: '#4f46e5' }} /><div><strong>Owner</strong><p>Created the family. Can invite, and can delete anything in the family.</p></div></li>
              <li><span className="invite-role-dot" style={{ background: '#64748b' }} /><div><strong>Admin</strong><p>Can invite relatives and help keep the library in order.</p></div></li>
              <li><span className="invite-role-dot" style={{ background: '#1e293b' }} /><div><strong>Member</strong><p>Can add memories and see everything. Only the person who added something can delete it.</p></div></li>
            </ul>
          </section>
        </aside>
      </div>

      <section className="invite-join-card">
        <span className="invite-join-icon"><UsersIcon size={20} /></span>
        <div className="invite-join-copy">
          <h3>Joining another family?</h3>
          <p>If someone has sent you a family code, enter it here. Your account will move to that family library.</p>
          <form className="invite-join-form" onSubmit={join}>
            <input
              className="dash-input invite-join-input"
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value)}
              placeholder="Enter a family code"
              maxLength={12}
            />
            <button type="submit" className="dash-button dash-button-ghost" disabled={joining}>
              {joining ? 'Joining…' : 'Join family'}
            </button>
          </form>
          {joinError ? <p className="dash-form-error" role="alert">{joinError}</p> : null}
        </div>
        <span className="invite-join-art" aria-hidden="true"><FamilyIcon size={48} /></span>
      </section>
    </div>
  );
}
