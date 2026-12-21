import { useCallback, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { type Member, type Overview, updateFamilyRelation } from './api';
import { Avatar, Modal } from './components';
import { PlusIcon, UsersIcon } from './icons';

const RELATION_OPTIONS = [
  'Partner',
  'Parent',
  'Child',
  'Sibling',
  'Grandparent',
  'Grandchild',
  'Aunt / Uncle',
  'Cousin',
  'In-law',
  'Friend',
  'Family',
] as const;

const DEFAULT_RELATION = 'Family';

const PAD = 30;
const HEAD_W = 278;
const MEMBER_W = 258;
const CARD_H = 134;
const COLUMN_GAP = 108;
const ROW_GAP = 24;

type Layout = {
  width: number;
  height: number;
  headY: number;
  members: Array<{ member: Member; x: number; y: number }>;
};

function joinedLabel(value: string) {
  if (!value) return 'Recently';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

function buildLayout(members: Member[]): Layout {
  const childrenHeight = members.length
    ? members.length * CARD_H + (members.length - 1) * ROW_GAP
    : 0;
  const height = Math.max(CARD_H, childrenHeight);
  const offsetY = (height - childrenHeight) / 2;
  return {
    width: members.length ? HEAD_W + COLUMN_GAP + MEMBER_W : HEAD_W,
    height,
    headY: (height - CARD_H) / 2,
    members: members.map((member, index) => ({
      member,
      x: HEAD_W + COLUMN_GAP,
      y: offsetY + index * (CARD_H + ROW_GAP),
    })),
  };
}

function PersonCard({
  member,
  head = false,
  isMe = false,
  relation,
  canEdit = false,
  busy = false,
  onRelationChange,
}: {
  member: Member;
  head?: boolean;
  isMe?: boolean;
  relation?: string;
  canEdit?: boolean;
  busy?: boolean;
  onRelationChange?: (relation: string) => void;
}) {
  return (
    <div className={`ftree-card${head ? ' ftree-card-head' : ''}`}>
      <div className="ftree-card-top">
        <Avatar name={member.name} size={head ? 54 : 42} tone={head ? '#eef2ff' : undefined} ring={head} />
        <div className="ftree-card-text">
          <strong>
            {member.name || 'Family member'}
            {isMe ? <span className="ftree-you">You</span> : null}
          </strong>
          <span>{head ? 'Head of the family' : member.role}</span>
          <small>Joined {joinedLabel(member.joinedAt)}</small>
        </div>
      </div>

      {head ? (
        <span className="ftree-head-badge">At the centre</span>
      ) : canEdit ? (
        <label className="ftree-relation">
          <span>Relationship</span>
          <select
            value={relation ?? DEFAULT_RELATION}
            aria-label={`Relationship to ${member.name}`}
            disabled={busy}
            onChange={(event) => onRelationChange?.(event.target.value)}
          >
            {RELATION_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <div className="ftree-relation">
          <span>Relationship</span>
          <span className="ftree-relation-value">{relation ?? DEFAULT_RELATION}</span>
        </div>
      )}
    </div>
  );
}

export function FamilyTreeModal({
  open,
  onClose,
  overview,
}: {
  open: boolean;
  onClose: () => void;
  overview: Overview;
}) {
  const [relations, setRelations] = useState<Record<string, string>>(() => ({ ...overview.relations }));
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');

  // Relationships belong to the family: only the head (owner) may define or change them.
  const canEdit = overview.family.role === 'Owner';
  const canInvite = overview.family.role === 'Owner' || overview.family.role === 'Admin';

  const changeRelation = useCallback(
    async (memberId: string, relation: string, previous: string) => {
      if (!canEdit) return;
      setRelations((current) => ({ ...current, [memberId]: relation }));
      setSavingId(memberId);
      setError('');
      try {
        const data = await updateFamilyRelation(memberId, relation);
        setRelations({ ...data.relations });
      } catch (err) {
        setRelations((current) => ({ ...current, [memberId]: previous }));
        setError(err instanceof Error ? err.message : 'Could not save that relationship');
      } finally {
        setSavingId('');
      }
    },
    [canEdit],
  );

  const head = useMemo<Member>(() => {
    const owner = overview.members.find((member) => member.role === 'Owner');
    const me = overview.members.find((member) => member.id === overview.me.id);
    const found = owner ?? me;
    if (found) return found;
    return {
      id: overview.me.id,
      name: overview.me.name,
      email: overview.me.email,
      role: 'Member',
      joinedAt: '',
      initials: overview.me.initials,
    };
  }, [overview]);

  const others = useMemo(
    () => overview.members.filter((member) => member.id !== head.id),
    [overview.members, head.id],
  );

  const layout = useMemo(() => buildLayout(others), [others]);

  const boardWidth = layout.width + PAD * 2;
  const boardHeight = layout.height + PAD * 2;

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Our family tree"
      subtitle={`Everyone in ${overview.family.name}, with ${head.name} at the centre.`}
      footer={
        <div className="ftree-modal-footer">
          <span className="ftree-footer-count">
            <UsersIcon size={16} />
            {overview.members.length} {overview.members.length === 1 ? 'person' : 'people'} in this tree
          </span>
          {canInvite ? (
            <Link
              to="/dashboard/invite"
              className="dash-button dash-button-ghost dash-button-small"
              onClick={onClose}
            >
              <PlusIcon size={15} />
              Invite someone
            </Link>
          ) : null}
        </div>
      }
    >
      <div className="ftree-scroll">
        <div className="ftree-board" style={{ width: boardWidth, height: boardHeight }}>
          <svg
            className="ftree-lines"
            width={boardWidth}
            height={boardHeight}
            viewBox={`0 0 ${boardWidth} ${boardHeight}`}
            aria-hidden="true"
            focusable="false"
          >
            {layout.members.map(({ member, y }) => {
              const rootX = PAD + HEAD_W;
              const childX = PAD + HEAD_W + COLUMN_GAP;
              const midX = PAD + HEAD_W + COLUMN_GAP / 2;
              const rootY = PAD + layout.headY + CARD_H / 2;
              const childY = PAD + y + CARD_H / 2;
              return (
                <path
                  key={`line-${member.id}`}
                  d={`M ${rootX} ${rootY} H ${midX} V ${childY} H ${childX}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}
          </svg>

          <div
            className="ftree-position ftree-position-head"
            style={{ left: PAD, top: PAD + layout.headY, width: HEAD_W }}
          >
            <PersonCard member={head} head isMe={head.id === overview.me.id} />
          </div>

          {layout.members.map(({ member, x, y }) => {
            const relation = relations[member.id] ?? DEFAULT_RELATION;
            return (
              <div
                key={member.id}
                className="ftree-position"
                style={{ left: PAD + x, top: PAD + y, width: MEMBER_W }}
              >
                <PersonCard
                  member={member}
                  isMe={member.id === overview.me.id}
                  relation={relation}
                  canEdit={canEdit}
                  busy={savingId === member.id}
                  onRelationChange={(next) => void changeRelation(member.id, next, relation)}
                />
              </div>
            );
          })}
        </div>
      </div>

      {others.length ? (
        <p className="ftree-hint">
          {canEdit
            ? 'As the head of this family, you choose how each person is related.'
            : `Only ${head.name}, the head of this family, can change these relationships.`}
        </p>
      ) : (
        <p className="ftree-hint">
          It’s just {head.name} so far. Invite another family member and they’ll appear here, connected.
        </p>
      )}
      {error ? (
        <p className="ftree-hint ftree-error" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
