import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { api, getToken, type Member, type Overview, updateFamilyRelation } from './api';
import { Modal } from './components';
import { useDashboard } from './context';
import { ChevronDownIcon, FamilyIcon, PlusIcon, SearchIcon, UsersIcon } from './icons';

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

const RELATION_GROUPS: Array<{ key: string; title: string; relations: string[] }> = [
  { key: 'partner', title: 'Partner', relations: ['Partner'] },
  { key: 'parents', title: 'Parents & Grandparents', relations: ['Parent', 'Grandparent'] },
  { key: 'children', title: 'Children & Grandchildren', relations: ['Child', 'Grandchild'] },
  { key: 'siblings', title: 'Siblings & Cousins', relations: ['Sibling', 'Cousin'] },
  { key: 'extended', title: 'Extended Family', relations: ['Aunt / Uncle', 'In-law'] },
  { key: 'friends', title: 'Friends & Family', relations: ['Friend', 'Family'] },
];

const HEAD_W = 260;
const HEAD_H = 120;
const GROUP_W = 372;
const GAP_X = 108;
const GROUP_GAP = 34;
const GROUP_PAD_TOP = 26;
const GROUP_PAD_BOTTOM = 16;
const ROW_H = 46;
const ROW_GAP = 10;

type GroupRow = {
  member: Member;
  relation: string;
  rowY: number;
};

type GroupLayout = {
  key: string;
  title: string;
  y: number;
  height: number;
  rows: GroupRow[];
};

type BoardLayout = {
  width: number;
  height: number;
  headY: number;
  groups: GroupLayout[];
};

function groupKeyForRelation(relation: string): string {
  const match = RELATION_GROUPS.find((group) => group.relations.includes(relation));
  return match?.key ?? 'friends';
}

function buildBoardLayout(
  members: Member[],
  relations: Record<string, string>,
): BoardLayout {
  const buckets = new Map<string, GroupRow[]>();

  for (const member of members) {
    const relation = relations[member.id] ?? DEFAULT_RELATION;
    const key = groupKeyForRelation(relation);
    const rows = buckets.get(key) ?? [];
    rows.push({ member, relation, rowY: 0 });
    buckets.set(key, rows);
  }

  const groups: GroupLayout[] = [];
  let cursorY = 0;

  for (const config of RELATION_GROUPS) {
    const rows = buckets.get(config.key);
    if (!rows?.length) continue;
    const height =
      GROUP_PAD_TOP + rows.length * ROW_H + Math.max(0, rows.length - 1) * ROW_GAP + GROUP_PAD_BOTTOM;
    const laidOutRows = rows.map((row, index) => ({
      ...row,
      rowY: cursorY + GROUP_PAD_TOP + index * (ROW_H + ROW_GAP) + ROW_H / 2,
    }));
    groups.push({ key: config.key, title: config.title, y: cursorY, height, rows: laidOutRows });
    cursorY += height + GROUP_GAP;
  }

  const contentHeight = groups.length ? cursorY - GROUP_GAP : 0;
  const height = Math.max(HEAD_H, contentHeight);
  return {
    width: HEAD_W + GAP_X + GROUP_W,
    height,
    headY: (height - HEAD_H) / 2,
    groups,
  };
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
  const [query, setQuery] = useState('');
  const [scale, setScale] = useState(1);
  const [transferMsg, setTransferMsg] = useState('');
  const [transferBusy, setTransferBusy] = useState('');
  const stageRef = useRef<HTMLDivElement>(null);
  const { refresh, toast } = useDashboard();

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

  const search = query.trim().toLowerCase();
  const filteredOthers = useMemo(() => {
    if (!search) return others;
    return others.filter((member) => {
      const relation = relations[member.id] ?? DEFAULT_RELATION;
      return (
        member.name.toLowerCase().includes(search) ||
        relation.toLowerCase().includes(search) ||
        member.role.toLowerCase().includes(search)
      );
    });
  }, [others, relations, search]);

  const layout = useMemo(
    () => buildBoardLayout(filteredOthers, relations),
    [filteredOthers, relations],
  );

  const fitToStage = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const padLeft = Number.parseFloat(window.getComputedStyle(stage).paddingLeft) || 0;
    const available = Math.max(200, stage.clientWidth - padLeft - 44);
    const next = Math.min(1, Math.max(0.38, available / layout.width));
    setScale(Number(next.toFixed(2)));
  }, [layout.width]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(fitToStage, 60);
    return () => window.clearTimeout(timer);
  }, [open, fitToStage]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => fitToStage();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open, fitToStage]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const downloadTreeFile = async (path: string, filename: string) => {
    if (transferBusy) return;
    setTransferBusy(path);
    setError('');
    setTransferMsg('');
    try {
      const token = getToken();
      const response = await fetch(`/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? 'Could not export the family tree');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(`${filename} downloaded`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export the family tree');
    } finally {
      setTransferBusy('');
    }
  };

  const importGedcom = async (file: File) => {
    if (transferBusy) return;
    setTransferBusy('import');
    setError('');
    setTransferMsg('');
    try {
      const gedcom = await file.text();
      const payload = await api<{ matched: number; note: string }>('/family/tree/gedcom', {
        method: 'POST',
        body: JSON.stringify({ gedcom }),
      });
      setTransferMsg(`Imported ${payload.matched} relationship${payload.matched === 1 ? '' : 's'} from GEDCOM. ${payload.note}`);
      toast('Family tree imported');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import that GEDCOM file');
    } finally {
      setTransferBusy('');
    }
  };

  const hasResults = layout.groups.length > 0;
  const rootY = layout.headY + HEAD_H / 2;
  const hubX = HEAD_W + 42;
  const groupX = HEAD_W + GAP_X;

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Our family tree (${overview.members.length})`}
      subtitle={`Everyone in ${overview.family.name}, with ${head.name} at the centre.`}
    >
      <div className="ftree-toolbar">
        <label className="ftree-search">
          <SearchIcon size={17} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search family member or relation..."
            aria-label="Search family members"
          />
        </label>
        <button type="button" className="dash-button dash-button-ghost ftree-add-btn" onClick={() => void downloadTreeFile('/family/tree/pdf', 'family-tree.pdf')} disabled={Boolean(transferBusy)}>
          {transferBusy === '/family/tree/pdf' ? 'Exporting…' : 'Export PDF'}
        </button>
        <button type="button" className="dash-button dash-button-ghost ftree-add-btn" onClick={() => void downloadTreeFile('/family/tree/gedcom', 'family-tree.ged')} disabled={Boolean(transferBusy)}>
          {transferBusy === '/family/tree/gedcom' ? 'Exporting…' : 'GEDCOM'}
        </button>
        {canEdit ? (
          <label className="dash-button dash-button-ghost ftree-add-btn" style={{ cursor: 'pointer' }}>
            {transferBusy === 'import' ? 'Importing…' : 'Import GEDCOM'}
            <input
              type="file"
              accept=".ged,.gedcom,text/plain"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void importGedcom(file);
              }}
            />
          </label>
        ) : null}
        {canInvite ? (
          <Link
            to="/dashboard/invite"
            className="dash-button dash-button-pink ftree-add-btn"
            onClick={onClose}
          >
            <PlusIcon size={15} />
            Add Member
          </Link>
        ) : null}
      </div>
      {transferMsg ? <p className="feat-muted" style={{ margin: '4px 0 8px' }}>{transferMsg}</p> : null}
      {error && transferMsg === '' && transferBusy === '' ? <p className="feat-error" style={{ margin: '4px 0 8px' }}>{error}</p> : null}

      <div className="ftree-stage-wrap">
        <div className="ftree-stage" ref={stageRef}>
          {hasResults ? (
            <div
              className="ftree-zoom-wrap"
              style={{ width: layout.width * scale, height: layout.height * scale }}
            >
              <div
                className="ftree-board-v2"
                style={{
                  width: layout.width,
                  height: layout.height,
                  transform: `scale(${scale})`,
                }}
              >
                <svg
                  className="ftree-tree-lines"
                  width={layout.width}
                  height={layout.height}
                  viewBox={`0 0 ${layout.width} ${layout.height}`}
                  aria-hidden="true"
                  focusable="false"
                >
                  <path
                    d={`M ${HEAD_W} ${rootY} H ${hubX}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeDasharray="3 6"
                    strokeLinecap="round"
                  />
                  {layout.groups.map((group) =>
                    group.rows.map((row) => {
                      const curve = `M ${hubX} ${rootY} C ${hubX + 64} ${rootY}, ${groupX - 56} ${row.rowY}, ${groupX} ${row.rowY}`;
                      return (
                        <path
                          key={`line-${row.member.id}`}
                          d={curve}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeDasharray="3 6"
                          strokeLinecap="round"
                        />
                      );
                    }),
                  )}
                  <circle cx={hubX} cy={rootY} r="4.5" fill="#ffffff" stroke="currentColor" strokeWidth="1.8" />
                </svg>

                <div
                  className="ftree-head-card"
                  style={{ left: 0, top: layout.headY, width: HEAD_W, height: HEAD_H }}
                >
                  <span className="ftree-head-badge2" aria-hidden="true">
                    <FamilyIcon size={18} />
                  </span>
                  <strong className="ftree-head-name">
                    {head.name}
                    {head.id === overview.me.id ? <span className="ftree-member-you">You</span> : null}
                  </strong>
                  <span className="ftree-head-kicker">Family Head</span>
                  <span className="ftree-head-sub">
                    {overview.family.name} · {overview.members.length}{' '}
                    {overview.members.length === 1 ? 'member' : 'members'}
                  </span>
                </div>

                {layout.groups.map((group) => (
                  <section
                    className="ftree-cluster"
                    key={group.key}
                    style={{ left: groupX, top: group.y, width: GROUP_W, height: group.height }}
                    aria-label={group.title}
                  >
                    <span className="ftree-cluster-tab">
                      {group.title}
                      <span className="ftree-cluster-count">{group.rows.length}</span>
                    </span>
                    <div className="ftree-cluster-rows">
                      {group.rows.map(({ member, relation }) => {
                        const busy = savingId === member.id;
                        return (
                          <div
                            className={`ftree-member-row${busy ? ' is-saving' : ''}`}
                            key={member.id}
                          >
                            {canEdit ? (
                              <span className="ftree-relation-chip ftree-relation-select-wrap">
                                <select
                                  className="ftree-relation-select"
                                  value={relation}
                                  aria-label={`Relationship to ${member.name}`}
                                  disabled={busy}
                                  onChange={(event) =>
                                    void changeRelation(member.id, event.target.value, relation)
                                  }
                                >
                                  {RELATION_OPTIONS.map((option) => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDownIcon size={13} />
                              </span>
                            ) : (
                              <span className="ftree-relation-chip">{relation}</span>
                            )}
                            <span className="ftree-member-name" title={member.name}>
                              {member.name || 'Family member'}
                            </span>
                            {member.id === overview.me.id ? (
                              <span className="ftree-member-you">You</span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          ) : (
            <div className="ftree-empty">
              <span className="ftree-empty-icon">
                <SearchIcon size={20} />
              </span>
              <strong>No matching family members</strong>
              <p>
                {search
                  ? `Nobody matches “${query.trim()}”. Try another name or relation.`
                  : `It’s just ${head.name} so far. Invite another family member to grow the tree.`}
              </p>
              {canInvite ? (
                <Link
                  to="/dashboard/invite"
                  className="dash-button dash-button-pink dash-button-small"
                  onClick={onClose}
                >
                  <PlusIcon size={15} />
                  Invite someone
                </Link>
              ) : null}
            </div>
          )}
        </div>

        {hasResults ? (
          <div className="ftree-zoom-controls" role="group" aria-label="Tree zoom controls">
            <button
              type="button"
              className="ftree-zoom-btn"
              onClick={() => setScale((value) => Math.min(1.4, Number((value + 0.1).toFixed(2))))}
              disabled={scale >= 1.4}
              aria-label="Zoom in"
              title="Zoom in"
            >
              +
            </button>
            <button
              type="button"
              className="ftree-zoom-btn"
              onClick={() => setScale((value) => Math.max(0.38, Number((value - 0.1).toFixed(2))))}
              disabled={scale <= 0.38}
              aria-label="Zoom out"
              title="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              className="ftree-zoom-btn"
              onClick={fitToStage}
              aria-label="Fit tree to view"
              title="Fit tree to view"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
              </svg>
            </button>
          </div>
        ) : null}
      </div>

      {others.length ? (
        <p className="ftree-hint">
          <UsersIcon size={15} />
          <span>
            {canEdit
              ? 'As the head of this family, choose a relation on any member to move them into the right group.'
              : `Only ${head.name}, the head of this family, can change these relationships.`}
          </span>
        </p>
      ) : null}
      {error ? (
        <p className="ftree-hint ftree-error" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
