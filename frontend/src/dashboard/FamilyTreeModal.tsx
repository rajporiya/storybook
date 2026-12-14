import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import type { Member, Overview } from './api';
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
const HEAD_WIDTH = 230;
const MEMBER_WIDTH = 208;
const COLUMN_GAP = 104;
const ROW_GAP = 142;

type PersonData = {
  name: string;
  role: string;
  relation: string;
  head: boolean;
  memberId: string | null;
  onRelationChange?: (memberId: string, relation: string) => void;
};

type PersonNode = Node<PersonData, 'person'>;

function PersonNodeView({ data }: NodeProps<PersonNode>) {
  return (
    <div className={`ftree-node${data.head ? ' ftree-node-head' : ''}`}>
      <Handle id="src-left" type="source" position={Position.Left} className="ftree-handle" />
      <Handle id="src-right" type="source" position={Position.Right} className="ftree-handle" />
      <Handle id="tgt-left" type="target" position={Position.Left} className="ftree-handle" />
      <Handle id="tgt-right" type="target" position={Position.Right} className="ftree-handle" />

      <div className="ftree-node-main">
        <Avatar name={data.name} size={data.head ? 52 : 38} ring={data.head} />
        <div className="ftree-node-text">
          <strong>{data.name}</strong>
          <span>{data.head ? 'Head of the family' : data.role}</span>
        </div>
      </div>

      {data.head ? (
        <span className="ftree-head-badge">At the centre</span>
      ) : (
        <label className="ftree-relation nodrag nowheel">
          <span>Relationship</span>
          <select
            value={data.relation}
            aria-label={`Relationship to ${data.name}`}
            onChange={(event) => {
              if (data.memberId) data.onRelationChange?.(data.memberId, event.target.value);
            }}
          >
            {RELATION_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

const nodeTypes = { person: PersonNodeView };

function relationStorageKey(familyId: string) {
  return `storybook.family-tree.relations.${familyId}`;
}

function loadRelations(familyId: string): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(relationStorageKey(familyId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, string> = {};
    for (const [memberId, relation] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof relation === 'string') result[memberId] = relation;
    }
    return result;
  } catch {
    return {};
  }
}

function buildTree(
  head: Member,
  others: Member[],
  relations: Record<string, string>,
  onRelationChange: (memberId: string, relation: string) => void,
): { nodes: PersonNode[]; edges: Edge[] } {
  const left = others.filter((_, index) => index % 2 === 0);
  const right = others.filter((_, index) => index % 2 === 1);

  const nodes: PersonNode[] = [
    {
      id: head.id,
      type: 'person',
      position: { x: -HEAD_WIDTH / 2, y: 0 },
      data: {
        name: head.name,
        role: head.role,
        relation: '',
        head: true,
        memberId: null,
      },
    },
  ];

  const edges: Edge[] = [];

  const placeMembers = (members: Member[], side: 'left' | 'right') => {
    const x =
      side === 'left'
        ? -(HEAD_WIDTH / 2 + COLUMN_GAP + MEMBER_WIDTH)
        : HEAD_WIDTH / 2 + COLUMN_GAP;

    members.forEach((member, index) => {
      const y = (index - (members.length - 1) / 2) * ROW_GAP;
      const relation = relations[member.id] ?? DEFAULT_RELATION;

      nodes.push({
        id: member.id,
        type: 'person',
        position: { x, y },
        data: {
          name: member.name,
          role: member.role,
          relation,
          head: false,
          memberId: member.id,
          onRelationChange,
        },
      });

      edges.push({
        id: `${head.id}-${member.id}`,
        source: head.id,
        target: member.id,
        sourceHandle: side === 'left' ? 'src-left' : 'src-right',
        targetHandle: side === 'left' ? 'tgt-right' : 'tgt-left',
        type: 'smoothstep',
        animated: false,
        label: relation,
        labelShowBg: true,
        labelBgPadding: [8, 5],
        labelBgBorderRadius: 999,
        labelBgStyle: { fill: '#ffffff', stroke: 'rgba(79, 70, 229, 0.22)', strokeWidth: 1 },
        labelStyle: { fill: '#4338ca', fontSize: 11, fontWeight: 800 },
        style: { stroke: 'rgba(79, 70, 229, 0.38)', strokeWidth: 1.8 },
      });
    });
  };

  placeMembers(left, 'left');
  placeMembers(right, 'right');

  return { nodes, edges };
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
  const familyId = overview.family.id;
  const [relations, setRelations] = useState<Record<string, string>>(() => loadRelations(familyId));

  useEffect(() => {
    try {
      window.localStorage.setItem(relationStorageKey(familyId), JSON.stringify(relations));
    } catch {
      // Local storage can be unavailable in private browsing; the tree still works for this session.
    }
  }, [familyId, relations]);

  const handleRelationChange = useCallback((memberId: string, relation: string) => {
    setRelations((current) => ({ ...current, [memberId]: relation }));
  }, []);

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

  const tree = useMemo(
    () => buildTree(head, others, relations, handleRelationChange),
    [head, others, relations, handleRelationChange],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<PersonNode>(tree.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(tree.edges);

  useEffect(() => {
    setNodes((current) => {
      const positions = new Map(current.map((node) => [node.id, node.position] as const));
      return tree.nodes.map((node) => {
        const position = positions.get(node.id);
        return position ? { ...node, position } : node;
      });
    });
    setEdges(tree.edges);
  }, [tree, setNodes, setEdges]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Our family tree"
      subtitle={`${head.name} sits at the centre, connected to everyone in ${overview.family.name}. Drag the cards around, or choose how each person is related.`}
      footer={
        <div className="ftree-modal-footer">
          <span className="ftree-footer-count">
            <UsersIcon size={16} />
            {overview.members.length} {overview.members.length === 1 ? 'person' : 'people'} in this tree
          </span>
          <Link
            to="/dashboard/invite"
            className="dash-button dash-button-ghost dash-button-small"
            onClick={onClose}
          >
            <PlusIcon size={15} />
            Invite someone
          </Link>
        </div>
      }
    >
      <div className="ftree-canvas" role="application" aria-label="Family tree">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.12 }}
          minZoom={0.3}
          maxZoom={1.6}
          nodesConnectable={false}
          elementsSelectable={false}
          edgesFocusable={false}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} color="#d7ddea" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      {others.length === 0 ? (
        <p className="ftree-hint">
          It’s just {head.name} so far. Invite another family member and they’ll appear here, connected.
        </p>
      ) : null}
    </Modal>
  );
}
