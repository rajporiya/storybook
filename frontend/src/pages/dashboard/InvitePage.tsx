import { useState, type FormEvent } from 'react';
import { api, formatDate } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { Avatar, PageHeader } from '../../dashboard/components';
import { CheckIcon, CopyIcon, FamilyIcon, LinkIcon, UsersIcon } from '../../dashboard/icons';

export function InvitePage() {
  const { overview, refresh, toast } = useDashboard();
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');

  if (!overview) return null;

  const inviteLink = `${window.location.origin}/signup?family=${overview.family.inviteCode}`;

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

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim()) return;
    setSending(true);
    try {
      const payload = await api<{ sent: boolean; email: string; link: string; code: string; message: string }>('/family/members/invite', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setSentTo(payload.email);
      setEmailSent(payload.sent);
      setEmail('');
      toast(payload.message);
      if (!payload.sent) {
        const subject = encodeURIComponent(`Join ${overview.family.name} on StoryBook`);
        const body = encodeURIComponent(
          `Come and join our family library on StoryBook.\n\nUse this link: ${payload.link}\n\nOr use the family code: ${payload.code}\n\nEverything we keep is private to the family.`,
        );
        window.open(`mailto:${payload.email}?subject=${subject}&body=${body}`, '_self');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create that invite');
    } finally {
      setSending(false);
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

          <div className="invite-divider"><span>or send a personal email</span></div>

          <form className="invite-email-form" onSubmit={send}>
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
            <button type="submit" className="dash-button dash-button-ghost" disabled={sending}>
              {sending ? 'Preparing…' : 'Send invite'}
            </button>
          </form>
          {sentTo ? (
            <p className="invite-sent-note">
              <CheckIcon size={15} />{' '}
              {emailSent
                ? `Invite email sent to ${sentTo}`
                : `Invite ready for ${sentTo}. Your email app has opened with the message.`}
            </p>
          ) : null}
          <p className="dash-field-hint">
            {emailSent
              ? 'The invite was sent from your family library. The family code does not expire.'
              : 'The email opens in your own email app. The family code does not expire.'}
          </p>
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
