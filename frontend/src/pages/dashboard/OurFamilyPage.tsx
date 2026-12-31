import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { api, mergeRealtimeMemory, type Memory } from '../../dashboard/api';
import { useDashboard } from '../../dashboard/context';
import { onRealtime } from '../../dashboard/realtime';
import { MemoryCard } from '../../dashboard/MemoryCard';
import { FamilyTreeModal } from '../../dashboard/FamilyTreeModal';
import { Avatar, AvatarStack, SectionLabel } from '../../dashboard/components';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CapsuleIcon,
  CheckIcon,
  FamilyIcon,
  HeartIcon,
  PhotosIcon,
  PlusIcon,
  QuestionIcon,
  SparkleIcon,
  UsersIcon,
} from '../../dashboard/icons';

export function OurFamilyPage() {
  const { overview, refresh, openComposer, toast, dataVersion } = useDashboard();
  const [memories, setMemories] = useState<Memory[]>(overview?.latest ?? []);
  const [question, setQuestion] = useState(overview?.question ?? null);
  const [questionOffset, setQuestionOffset] = useState(0);
  const [questionBusy, setQuestionBusy] = useState(false);
  const [treeOpen, setTreeOpen] = useState(false);

  useEffect(() => {
    setMemories(overview?.latest ?? []);
    setQuestion(overview?.question ?? null);
  }, [overview?.latest, overview?.question, dataVersion]);

  useEffect(() => {
    const offCreated = onRealtime('memory:created', () => void refresh());
    const offDeleted = onRealtime('memory:deleted', (data) => {
      if (data?.id) setMemories((current) => current.filter((memory) => memory.id !== data.id));
    });
    const offUpdated = onRealtime('memory:updated', (data) => {
      const incoming = data?.memory as Memory | undefined;
      if (!incoming?.id) return;
      setMemories((current) => current.map((memory) => (memory.id === incoming.id ? mergeRealtimeMemory(memory, incoming) : memory)));
    });
    const offGuest = onRealtime('guest:submitted', () => void refresh());
    return () => {
      offCreated();
      offDeleted();
      offUpdated();
      offGuest();
    };
  }, [refresh]);

  if (!overview) return null;

  const memberLabel = overview.members.length === 1 ? 'Just you so far' : `${overview.members.length} people in the family`;
  const familyRole = overview.family.role === 'Owner' ? 'Owner' : overview.family.role;
  const canInvite = overview.family.role === 'Owner' || overview.family.role === 'Admin';

  const updateMemory = (updated: Memory) => {
    setMemories((current) => current.map((memory) => (memory.id === updated.id ? updated : memory)));
  };

  const removeMemory = (id: string) => {
    setMemories((current) => current.filter((memory) => memory.id !== id));
    void refresh();
  };

  const showAnother = async () => {
    if (questionBusy) return;
    setQuestionBusy(true);
    try {
      const nextOffset = questionOffset + 1;
      const payload = await api<{ prompt: string; chapter: string; answered: boolean }>(`/family/question-of-day?offset=${nextOffset}`);
      setQuestion(payload);
      setQuestionOffset(nextOffset);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load another question');
    } finally {
      setQuestionBusy(false);
    }
  };

  return (
    <div className="dash-page our-family-page">
      <header className="family-hero">
        <span className="dash-eyebrow"><span className="dash-dot dash-dot-pink" />My Family</span>
        <h1 className="family-title">{overview.family.name}</h1>

        <div className="family-pills">
          <span className="family-role-pill">
            <span className="family-role-dot" style={{ background: familyRole === 'Owner' ? '#4f46e5' : '#64748b' }} />
            {familyRole}
          </span>
          <span className="family-count-pill">
            <UsersIcon size={15} />
            {memberLabel}
          </span>
          {overview.stats.streak && overview.stats.streak.current > 0 ? (
            <span className="family-count-pill" title={`Longest streak: ${overview.stats.streak.longest} days · ${overview.stats.streak.totalDays} active days`}>
              <SparkleIcon size={15} />
              {overview.stats.streak.current} day streak
            </span>
          ) : null}
        </div>

        <div className="family-members-row">
          <AvatarStack members={overview.members} size={44} />
          <button
            type="button"
            className="dash-button dash-button-ghost family-tree-button"
            onClick={() => setTreeOpen(true)}
            aria-label="Open the family tree"
          >
            <FamilyIcon size={17} />
            Family
          </button>
          {canInvite ? (
            <Link to="/dashboard/invite" className="dash-button dash-button-pink family-invite-button">
              <UsersIcon size={17} />
              Invite
            </Link>
          ) : null}
        </div>
      </header>

      {question ? (
        <section className={`family-question${question.answered ? ' is-answered' : ''}`} aria-label="A question for you">
          <div className="family-question-top">
            <span className="family-question-label">
              <span className="dash-dot dash-dot-mint" />
              A question for you
            </span>
            <span className="family-question-chapter">{question.chapter}</span>
          </div>
          <h2 className="family-question-text">{question.prompt}</h2>
          {question.answered ? (
            <div className="family-question-actions">
              <span className="family-answered-pill"><CheckIcon size={15} /> Answered</span>
              <Link to="/dashboard/memories" className="family-question-secondary">Read your answer <ArrowRightIcon size={16} /></Link>
              <button type="button" className="family-question-secondary" onClick={() => void showAnother()} disabled={questionBusy}>
                {questionBusy ? 'Finding one…' : 'Show another'}
              </button>
            </div>
          ) : (
            <div className="family-question-actions">
              <button type="button" className="family-answer-button" onClick={() => openComposer({ question: question.prompt })}>
                <span>Answer</span>
                <span className="family-answer-tile"><ArrowRightIcon size={18} /></span>
              </button>
              <button type="button" className="family-question-secondary" onClick={() => void showAnother()} disabled={questionBusy}>
                {questionBusy ? 'Finding one…' : 'Show another'}
              </button>
            </div>
          )}
          <span className="family-question-glow" aria-hidden="true" />
        </section>
      ) : null}

      <div className="family-layout">
        <section className="family-feed" aria-label="Latest in the family">
          <SectionLabel
            right={
              <span className="family-count-badge">
                {overview.stats.memories} {overview.stats.memories === 1 ? 'memory' : 'memories'}
              </span>
            }
          >
            Latest in the family
          </SectionLabel>

          {memories.length ? (
            <div className="family-feed-list">
              {memories.map((memory, index) => (
                <MemoryCard
                  key={memory.id}
                  memory={memory}
                  onChange={updateMemory}
                  onDelete={removeMemory}
                  onToast={toast}
                  featured={index === 0}
                />
              ))}
              {overview.stats.memories > memories.length ? (
                <Link to="/dashboard/memories" className="family-see-all">
                  See all {overview.stats.memories} memories <ArrowRightIcon size={16} />
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="family-empty">
              <div className="family-empty-art" aria-hidden="true">
                <span className="family-empty-photo family-empty-photo-a" />
                <span className="family-empty-photo family-empty-photo-b" />
                <span className="family-empty-photo family-empty-photo-c" />
                <span className="family-empty-spark"><SparkleIcon size={20} /></span>
              </div>
              <h2>The first page is waiting</h2>
              <p>Every family library starts with one memory. A photo, a few words, the sound of someone’s voice.</p>
              <button type="button" className="dash-button dash-button-primary" onClick={() => openComposer()}>
                <PlusIcon size={17} />
                Add the first memory
              </button>
              <button type="button" className="dash-text-button" onClick={() => openComposer({ question: question?.prompt })}>
                Or answer today’s question
              </button>
            </div>
          )}
        </section>

        <aside className="family-rail">
          <section className="family-rail-card family-stats-card">
            <SectionLabel>Family at a glance</SectionLabel>
            <div className="family-stats-grid">
              <Link to="/dashboard/memories" className="family-stat">
                <span className="family-stat-icon family-stat-pink"><FamilyIcon size={17} /></span>
                <strong>{overview.stats.memories}</strong>
                <small>Memories</small>
              </Link>
              <Link to="/dashboard/photos" className="family-stat">
                <span className="family-stat-icon family-stat-blue"><PhotosIcon size={17} /></span>
                <strong>{overview.stats.photos + overview.stats.albums}</strong>
                <small>Photos & albums</small>
              </Link>
              <Link to="/dashboard/loved-ones" className="family-stat">
                <span className="family-stat-icon family-stat-orange"><HeartIcon size={17} /></span>
                <strong>{overview.stats.lovedOnes}</strong>
                <small>Loved ones</small>
              </Link>
              <Link to="/dashboard/capsules" className="family-stat">
                <span className="family-stat-icon family-stat-mint"><CapsuleIcon size={17} /></span>
                <strong>{overview.stats.capsules}</strong>
                <small>Capsules</small>
              </Link>
            </div>
          </section>

          {canInvite ? (
            <section className="family-rail-card family-invite-card">
              <span className="family-rail-kicker"><UsersIcon size={15} /> Bring the family in</span>
              <h3>Invite by email.</h3>
              <p>We’re a private library. Add a family member with their email and password, and they can sign in straight away.</p>
              <Link to="/dashboard/invite" className="family-invite-link">
                Add a family member <ArrowUpRightIcon size={15} />
              </Link>
            </section>
          ) : null}

          <section className="family-rail-card">
            <SectionLabel>Everyone here</SectionLabel>
            <div className="family-member-list">
              {overview.members.map((member) => (
                <div className="family-member-row" key={member.id}>
                  <Avatar name={member.name} size={38} />
                  <span>
                    <strong>{member.name}{member.id === overview.me.id ? ' (you)' : ''}</strong>
                    <small>{member.role}</small>
                  </span>
                </div>
              ))}
            </div>
            {overview.members.length === 1 ? (
              <p className="family-rail-note">It’s just you so far. The stories get better with everyone in.</p>
            ) : null}
            {canInvite ? (
              <Link to="/dashboard/invite" className="dash-link-row">
                Invite someone <ArrowRightIcon size={15} />
              </Link>
            ) : null}
          </section>

          {overview.onThisDay?.length ? (
            <section className="family-rail-card">
              <SectionLabel>On this day</SectionLabel>
              <div className="family-member-list">
                {overview.onThisDay.slice(0, 4).map((memory) => (
                  <Link key={memory.id} to="/dashboard/memories" className="family-member-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                    <span className="family-stat-icon family-stat-orange"><HeartIcon size={16} /></span>
                    <span>
                      <strong>{memory.title}</strong>
                      <small>{new Date(memory.createdAt).getFullYear()} · {memory.author.name}</small>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {overview.todayMoments?.length ? (
            <section className="family-rail-card">
              <SectionLabel>Today in the family</SectionLabel>
              <div className="family-member-list">
                {overview.todayMoments.map((moment) => (
                  <div key={`${moment.id}-${moment.event}`} className="family-member-row">
                    <Avatar name={moment.name} size={38} />
                    <span>
                      <strong>{moment.name}</strong>
                      <small>{moment.event === 'birthday' ? 'Today is their birthday' : 'Anniversary today'}{moment.relationship ? ` · ${moment.relationship}` : ''}</small>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="family-rail-card family-nudge-card">
            <span className="family-nudge-icon"><QuestionIcon size={18} /></span>
            <div>
              <h3>Ask someone a question</h3>
              <p>Pick one of 46 questions and send it to a relative. Their answer becomes a memory.</p>
              <Link to="/dashboard/questions" className="family-invite-link">Open the question bank <ArrowRightIcon size={15} /></Link>
            </div>
          </section>
        </aside>
      </div>

      <FamilyTreeModal
        key={overview.family.id}
        open={treeOpen}
        onClose={() => setTreeOpen(false)}
        overview={overview}
      />
    </div>
  );
}
