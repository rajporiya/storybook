import type { ReactNode } from 'react';
import {
  BookIcon,
  CapsuleIcon,
  CreditCardIcon,
  FamilyIcon,
  HeartIcon,
  HomeIcon,
  LibraryIcon,
  PhotosIcon,
  QuestionIcon,
  ShieldIcon,
  StoriesIcon,
  TimelineIcon,
  UsersIcon,
} from '../dashboard/icons';
import { AdminBadge, AdminPerson } from './components';
import { formatBytes, formatDate, formatDateTime, formatLimitMb, type AdminRecord } from './adminApi';

export type AdminOption = { value: string; label: string };

export type AdminOptionContext = {
  families: AdminOption[];
  users: AdminOption[];
};

export type AdminFieldType =
  | 'text'
  | 'email'
  | 'password'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'number'
  | 'datetime'
  | 'lines'
  | 'json';

export type AdminField = {
  name: string;
  label: string;
  type?: AdminFieldType;
  placeholder?: string;
  hint?: string;
  required?: boolean;
  requiredOnCreate?: boolean;
  full?: boolean;
  rows?: number;
  nullable?: boolean;
  options?: (context: AdminOptionContext) => AdminOption[];
};

export type AdminColumn = {
  key: string;
  label: string;
  render?: (item: AdminRecord) => ReactNode;
  align?: 'left' | 'right';
};

export type AdminResourceConfig = {
  key: string;
  label: string;
  singular: string;
  description: string;
  icon: (props: { size?: number }) => JSX.Element;
  searchKeys: string[];
  familyScoped?: boolean;
  fields: AdminField[];
  columns: AdminColumn[];
  defaults: (context: AdminOptionContext) => AdminRecord;
  labelKey: string;
  deleteWarning: string;
  addLabel?: string;
};

const chapters = [
  'Growing Up',
  'Holidays & Traditions',
  'Around the Table',
  'Love & Relationships',
  'Life Lessons',
  'The Stories We Retell',
  'Work & Purpose',
  'Adventures & Travel',
  'Only You Would Know',
  'Music & Hobbies',
];

const familyOptions = (context: AdminOptionContext) => context.families;
const userOptions = (context: AdminOptionContext) => context.users;
const familyOptionsWithNone = (context: AdminOptionContext) => [
  { value: '', label: 'No family' },
  ...context.families,
];

function Thumb({ src, alt }: { src?: string; alt?: string }) {
  if (!src) return <span className="adm-thumb adm-thumb-empty" aria-hidden="true" />;
  return <img className="adm-thumb" src={src} alt={alt ?? ''} loading="lazy" />;
}

function excerpt(value: string, max = 88) {
  if (!value) return '';
  return value.length > max ? `${value.slice(0, max).trim()}…` : value;
}

function StorageCell({ item }: { item: AdminRecord }) {
  const usedBytes = Number(item.storageUsedBytes ?? 0);
  const limitMb = Math.max(1, Number(item.effectiveStorageLimitMb ?? item.planStorageLimitMb ?? 1024));
  const limitBytes = limitMb * 1024 * 1024;
  const percent = Math.max(0, Math.min(100, (usedBytes / limitBytes) * 100));
  const planLimitMb = Number(item.planStorageLimitMb ?? 0);
  const raised = planLimitMb > 0 && limitMb > planLimitMb;
  return (
    <span className="adm-storage" title={`Personal content ${formatBytes(usedBytes)} · Family total ${formatBytes(Number(item.familyStorageUsedBytes ?? usedBytes))}`}>
      <span className="adm-storage-top">
        <strong>{formatBytes(usedBytes)}</strong>
        <span>of {formatLimitMb(limitMb)}</span>
        {raised ? <AdminBadge tone="accent">Raised</AdminBadge> : null}
      </span>
      <span className="adm-storage-track" aria-hidden="true">
        <span style={{ width: `${percent > 0 ? Math.max(3, percent) : 0}%` }} />
      </span>
    </span>
  );
}

export const resourceConfigs: Record<string, AdminResourceConfig> = {
  families: {
    key: 'families',
    label: 'Families',
    singular: 'family',
    description: 'Create a family, set its plan and invite code, or remove it with all of its content.',
    icon: FamilyIcon,
    searchKeys: ['name', 'inviteCode', 'ownerName'],
    labelKey: 'name',
    addLabel: 'New family',
    deleteWarning:
      'The family and every memory, photo, album, timeline, capsule, loved one and question inside it will be permanently deleted. Members will be detached from the family.',
    fields: [
      { name: 'name', label: 'Family name', required: true, placeholder: 'The Dwarka Family' },
      { name: 'plan', label: 'Plan', type: 'select', options: () => [{ value: 'free', label: 'Free' }, { value: 'premium', label: 'Premium' }] },
      {
        name: 'storageLimitMb',
        label: 'Family storage limit (MB)',
        type: 'number',
        nullable: true,
        placeholder: 'Plan default',
        hint: 'Optional shared storage cap in MB. Leave empty for the plan default (1,024 MB Free / 102,400 MB Premium).',
      },
      {
        name: 'inviteCode',
        label: 'Invite code',
        placeholder: 'Auto-generated when left empty',
        hint: '4–24 letters, numbers or dashes. Leave empty and the server will create one.',
      },
      { name: 'ownerId', label: 'Family owner', type: 'select', required: true, options: userOptions, hint: 'The owner must already have a user account.' },
    ],
    columns: [
      {
        key: 'name',
        label: 'Family',
        render: (item) => <AdminPerson name={item.name} meta={`${item.memberCount ?? 0} member${item.memberCount === 1 ? '' : 's'}`} />,
      },
      {
        key: 'plan',
        label: 'Plan',
        render: (item) => <AdminBadge tone={item.plan === 'premium' ? 'accent' : 'neutral'}>{item.plan === 'premium' ? 'Premium' : 'Free'}</AdminBadge>,
      },
      { key: 'inviteCode', label: 'Invite code', render: (item) => <code className="adm-code">{item.inviteCode}</code> },
      { key: 'ownerName', label: 'Owner', render: (item) => <AdminPerson name={item.ownerName} avatar={false} /> },
      { key: 'memberCount', label: 'Members', align: 'right' },
      {
        key: 'workspace',
        label: 'Support workspace',
        render: (item) => (
          <a className="adm-panel-link" href={`/admin/families/${item.id}`}>
            Open 360° →
          </a>
        ),
      },
      { key: 'createdAt', label: 'Created', render: (item) => formatDate(item.createdAt) },
    ],
    defaults: (context) => ({
      name: '',
      plan: 'free',
      storageLimitMb: '',
      inviteCode: '',
      ownerId: context.users[0]?.value ?? '',
    }),
  },

  users: {
    key: 'users',
    label: 'Users',
    singular: 'user',
    description: 'Manage every account, reset passwords, move people between families and remove accounts.',
    icon: UsersIcon,
    searchKeys: ['name', 'email', 'familyName'],
    labelKey: 'name',
    addLabel: 'New user',
    deleteWarning:
      'The account will be permanently deleted and removed from its family. Content they created stays in the family archive. A family owner must be removed from ownership first.',
    fields: [
      { name: 'name', label: 'Full name', required: true, placeholder: 'Radha Patel' },
      { name: 'email', label: 'Email address', type: 'email', required: true, placeholder: 'radha@example.com' },
      {
        name: 'password',
        label: 'Password',
        type: 'password',
        placeholder: 'At least 8 characters',
        requiredOnCreate: true,
        hint: 'Leave blank when editing to keep the current password.',
      },
      { name: 'familyId', label: 'Family', type: 'select', options: familyOptionsWithNone, nullable: true },
      {
        name: 'familyRole',
        label: 'Family role',
        type: 'select',
        options: () => [
          { value: 'Owner', label: 'Owner' },
          { value: 'Admin', label: 'Admin' },
          { value: 'Member', label: 'Member' },
        ],
        hint: 'To demote an owner, transfer ownership from the Families section first.',
      },
      {
        name: 'storageLimitMb',
        label: 'Storage limit (MB)',
        type: 'number',
        nullable: true,
        placeholder: 'Plan default',
        hint: 'Leave empty for the plan default (1,024 MB Free / 102,400 MB Premium). Raising this raises the shared storage limit for the user’s family.',
      },
      { name: 'onboardingCompleted', label: 'Onboarding complete', type: 'checkbox', full: true },
    ],
    columns: [
      { key: 'name', label: 'User', render: (item) => <AdminPerson name={item.name} meta={item.email} /> },
      { key: 'familyName', label: 'Family' },
      {
        key: 'familyRole',
        label: 'Role',
        render: (item) =>
          item.familyId ? <AdminBadge tone={item.familyRole === 'Owner' ? 'dark' : 'neutral'}>{item.familyRole}</AdminBadge> : <span className="adm-muted">—</span>,
      },
      {
        key: 'onboardingCompleted',
        label: 'Status',
        render: (item) =>
          item.suspended ? (
            <AdminBadge tone="danger">Suspended</AdminBadge>
          ) : (
            <AdminBadge tone={item.onboardingCompleted ? 'success' : 'warning'}>
              {item.onboardingCompleted ? 'Active' : 'Onboarding'}
            </AdminBadge>
          ),
      },
      { key: 'storageUsedBytes', label: 'Storage', render: (item) => <StorageCell item={item} /> },
      { key: 'createdAt', label: 'Joined', render: (item) => formatDate(item.createdAt) },
    ],
    defaults: () => ({
      name: '',
      email: '',
      password: '',
      familyId: '',
      familyRole: 'Member',
      storageLimitMb: '',
      onboardingCompleted: false,
    }),
  },

  memories: {
    key: 'memories',
    label: 'Memories',
    singular: 'memory',
    description: 'Read, write, edit and remove every memory across the platform, including question answers.',
    icon: FamilyIcon,
    searchKeys: ['title', 'body', 'authorName', 'familyName'],
    familyScoped: true,
    labelKey: 'title',
    addLabel: 'New memory',
    deleteWarning: 'This memory, its photos, hearts, comments and perspectives will be permanently deleted.',
    fields: [
      { name: 'familyId', label: 'Family', type: 'select', required: true, options: familyOptions },
      { name: 'ownerId', label: 'Author', type: 'select', required: true, options: userOptions },
      { name: 'title', label: 'Title', required: true, full: true, placeholder: 'The flute at the Yamuna' },
      { name: 'body', label: 'Memory', type: 'textarea', required: true, full: true, rows: 6 },
      {
        name: 'photos',
        label: 'Photo URLs',
        type: 'lines',
        full: true,
        hint: 'One image URL or data URL per line. Leave empty for a text-only memory.',
      },
      {
        name: 'source',
        label: 'Source',
        type: 'select',
        options: () => [{ value: 'memory', label: 'Story' }, { value: 'question', label: 'Question answer' }],
      },
      { name: 'question', label: 'Question prompt', placeholder: 'Only used for question answers', full: true },
    ],
    columns: [
      {
        key: 'title',
        label: 'Memory',
        render: (item) => (
          <span className="adm-stack">
            <strong className="adm-primary-text">{item.title}</strong>
            <span className="adm-secondary-text">{excerpt(item.body)}</span>
          </span>
        ),
      },
      { key: 'familyName', label: 'Family' },
      { key: 'authorName', label: 'Author' },
      {
        key: 'source',
        label: 'Type',
        render: (item) => <AdminBadge tone={item.source === 'question' ? 'accent' : 'neutral'}>{item.source === 'question' ? 'Answer' : 'Story'}</AdminBadge>,
      },
      {
        key: 'engagement',
        label: 'Engagement',
        render: (item) => (
          <span className="adm-secondary-text">
            {item.heartCount ?? 0} heart{item.heartCount === 1 ? '' : 's'} · {item.commentCount ?? 0} comment{item.commentCount === 1 ? '' : 's'}
          </span>
        ),
      },
      { key: 'createdAt', label: 'Added', render: (item) => formatDate(item.createdAt) },
    ],
    defaults: (context) => ({
      familyId: context.families[0]?.value ?? '',
      ownerId: context.users[0]?.value ?? '',
      title: '',
      body: '',
      photos: '',
      source: 'memory',
      question: '',
    }),
  },

  'loved-ones': {
    key: 'loved-ones',
    label: 'Loved ones',
    singular: 'loved one',
    description: 'Maintain the people pages families use to remember someone who shaped them.',
    icon: HeartIcon,
    searchKeys: ['name', 'relationship', 'familyName'],
    familyScoped: true,
    labelKey: 'name',
    addLabel: 'New loved one',
    deleteWarning: 'This loved one and all of their story chapters will be permanently deleted.',
    fields: [
      { name: 'familyId', label: 'Family', type: 'select', required: true, options: familyOptions },
      { name: 'createdById', label: 'Created by', type: 'select', required: true, options: userOptions },
      { name: 'name', label: 'Name', required: true },
      { name: 'relationship', label: 'Relationship', placeholder: 'Mother, Grandad, friend…' },
      { name: 'birthDate', label: 'Birth date or place' },
      { name: 'deathDate', label: 'Death date (optional)' },
      { name: 'photo', label: 'Photo URL', full: true, hint: 'Use an image URL or data URL.' },
      { name: 'earlyYears', label: 'Early years', type: 'textarea', full: true, rows: 3 },
      { name: 'importantMoments', label: 'Important moments', type: 'textarea', full: true, rows: 3 },
      { name: 'specialMemories', label: 'Special memories', type: 'textarea', full: true, rows: 3 },
      { name: 'whoTheyAre', label: 'Who they are', type: 'textarea', full: true, rows: 3 },
    ],
    columns: [
      { key: 'name', label: 'Loved one', render: (item) => <AdminPerson name={item.name} meta={item.relationship} /> },
      { key: 'familyName', label: 'Family' },
      { key: 'createdByName', label: 'Created by' },
      { key: 'createdAt', label: 'Added', render: (item) => formatDate(item.createdAt) },
    ],
    defaults: (context) => ({
      familyId: context.families[0]?.value ?? '',
      createdById: context.users[0]?.value ?? '',
      name: '',
      relationship: '',
      birthDate: '',
      deathDate: '',
      photo: '',
      earlyYears: '',
      importantMoments: '',
      specialMemories: '',
      whoTheyAre: '',
    }),
  },

  albums: {
    key: 'albums',
    label: 'Albums',
    singular: 'album',
    description: 'Curate album records, covers and the photos with captions that sit inside them.',
    icon: PhotosIcon,
    searchKeys: ['title', 'description', 'familyName'],
    familyScoped: true,
    labelKey: 'title',
    addLabel: 'New album',
    deleteWarning: 'This album and its photo list will be permanently deleted. The original library photos are not removed.',
    fields: [
      { name: 'familyId', label: 'Family', type: 'select', required: true, options: familyOptions },
      { name: 'createdById', label: 'Created by', type: 'select', required: true, options: userOptions },
      { name: 'title', label: 'Album title', required: true, full: true },
      { name: 'description', label: 'Description', type: 'textarea', full: true, rows: 3 },
      { name: 'cover', label: 'Cover URL', full: true, hint: 'Leave blank to use the first album photo.' },
      {
        name: 'photos',
        label: 'Album photos',
        type: 'json',
        full: true,
        hint: 'A JSON array of { "url": "...", "caption": "...", "date": "..." } objects.',
      },
    ],
    columns: [
      {
        key: 'title',
        label: 'Album',
        render: (item) => (
          <span className="adm-media-cell">
            <Thumb src={item.cover} alt={item.title} />
            <span className="adm-stack">
              <strong className="adm-primary-text">{item.title}</strong>
              <span className="adm-secondary-text">{excerpt(item.description)}</span>
            </span>
          </span>
        ),
      },
      { key: 'familyName', label: 'Family' },
      { key: 'photoCount', label: 'Photos', align: 'right' },
      { key: 'createdByName', label: 'Created by' },
      { key: 'createdAt', label: 'Added', render: (item) => formatDate(item.createdAt) },
    ],
    defaults: (context) => ({
      familyId: context.families[0]?.value ?? '',
      createdById: context.users[0]?.value ?? '',
      title: '',
      description: '',
      cover: '',
      photos: '[]',
    }),
  },

  timelines: {
    key: 'timelines',
    label: 'Timelines',
    singular: 'timeline',
    description: 'Manage life timelines and the dated moments that appear on them.',
    icon: TimelineIcon,
    searchKeys: ['title', 'familyName'],
    familyScoped: true,
    labelKey: 'title',
    addLabel: 'New timeline',
    deleteWarning: 'This timeline and all of its events will be permanently deleted.',
    fields: [
      { name: 'familyId', label: 'Family', type: 'select', required: true, options: familyOptions },
      { name: 'createdById', label: 'Created by', type: 'select', required: true, options: userOptions },
      { name: 'title', label: 'Timeline title', required: true, full: true },
      {
        name: 'events',
        label: 'Timeline events',
        type: 'json',
        full: true,
        hint: 'A JSON array of { "title", "date", "place", "description", "photo" } objects.',
      },
    ],
    columns: [
      { key: 'title', label: 'Timeline', render: (item) => <AdminPerson name={item.title} avatar={false} /> },
      { key: 'familyName', label: 'Family' },
      { key: 'eventCount', label: 'Moments', align: 'right' },
      { key: 'createdByName', label: 'Created by' },
      { key: 'createdAt', label: 'Added', render: (item) => formatDate(item.createdAt) },
    ],
    defaults: (context) => ({
      familyId: context.families[0]?.value ?? '',
      createdById: context.users[0]?.value ?? '',
      title: '',
      events: '[]',
    }),
  },

  capsules: {
    key: 'capsules',
    label: 'Capsules',
    singular: 'capsule',
    description: 'Manage time capsules, their letters, photos and opening dates.',
    icon: CapsuleIcon,
    searchKeys: ['title', 'familyName'],
    familyScoped: true,
    labelKey: 'title',
    addLabel: 'New capsule',
    deleteWarning: 'This capsule, its letter and its photo list will be permanently deleted.',
    fields: [
      { name: 'familyId', label: 'Family', type: 'select', required: true, options: familyOptions },
      { name: 'createdById', label: 'Created by', type: 'select', required: true, options: userOptions },
      { name: 'title', label: 'Capsule title', required: true, full: true },
      { name: 'openAt', label: 'Opens at', type: 'datetime', required: true },
      { name: 'letter', label: 'Letter', type: 'textarea', full: true, rows: 5 },
      {
        name: 'photos',
        label: 'Photo URLs',
        type: 'lines',
        full: true,
        hint: 'One image URL or data URL per line.',
      },
    ],
    columns: [
      { key: 'title', label: 'Capsule', render: (item) => <AdminPerson name={item.title} avatar={false} /> },
      { key: 'familyName', label: 'Family' },
      { key: 'photoCount', label: 'Photos', align: 'right' },
      { key: 'openAt', label: 'Opens', render: (item) => formatDateTime(item.openAt) },
      {
        key: 'locked',
        label: 'Status',
        render: (item) => <AdminBadge tone={item.locked ? 'neutral' : 'success'}>{item.locked ? 'Sealed' : 'Open'}</AdminBadge>,
      },
    ],
    defaults: (context) => ({
      familyId: context.families[0]?.value ?? '',
      createdById: context.users[0]?.value ?? '',
      title: '',
      openAt: '',
      letter: '',
      photos: '',
    }),
  },

  library: {
    key: 'library',
    label: 'Library',
    singular: 'photo',
    description: 'Manage the shared photo shelf, captions and folders across every family.',
    icon: LibraryIcon,
    searchKeys: ['caption', 'folder', 'familyName'],
    familyScoped: true,
    labelKey: 'caption',
    addLabel: 'Add photo',
    deleteWarning: 'This photo will be permanently removed from the family library.',
    fields: [
      { name: 'familyId', label: 'Family', type: 'select', required: true, options: familyOptions },
      { name: 'createdById', label: 'Added by', type: 'select', required: true, options: userOptions },
      { name: 'photo', label: 'Photo URL', required: true, full: true, hint: 'Use an image URL or data URL.' },
      { name: 'caption', label: 'Caption' },
      { name: 'folder', label: 'Folder', placeholder: 'Family' },
    ],
    columns: [
      {
        key: 'caption',
        label: 'Photo',
        render: (item) => (
          <span className="adm-media-cell">
            <Thumb src={item.photo} alt={item.caption} />
            <span className="adm-stack">
              <strong className="adm-primary-text">{item.caption || 'Untitled photo'}</strong>
              <span className="adm-secondary-text">{item.folder}</span>
            </span>
          </span>
        ),
      },
      { key: 'familyName', label: 'Family' },
      { key: 'createdByName', label: 'Added by' },
      { key: 'createdAt', label: 'Added', render: (item) => formatDate(item.createdAt) },
    ],
    defaults: (context) => ({
      familyId: context.families[0]?.value ?? '',
      createdById: context.users[0]?.value ?? '',
      photo: '',
      caption: '',
      folder: 'Uncategorised',
    }),
  },

  questions: {
    key: 'questions',
    label: 'Questions',
    singular: 'question',
    description: 'Write custom questions, assign them to relatives and manage the answers.',
    icon: QuestionIcon,
    searchKeys: ['prompt', 'chapter', 'askedTo', 'familyName'],
    familyScoped: true,
    labelKey: 'prompt',
    addLabel: 'New question',
    deleteWarning: 'This question and its answer will be permanently deleted. Existing answer memories stay in the family archive.',
    fields: [
      { name: 'familyId', label: 'Family', type: 'select', required: true, options: familyOptions },
      { name: 'createdById', label: 'Created by', type: 'select', required: true, options: userOptions },
      { name: 'prompt', label: 'Question', type: 'textarea', required: true, full: true, rows: 3 },
      {
        name: 'chapter',
        label: 'Chapter',
        type: 'select',
        options: () => chapters.map((chapter) => ({ value: chapter, label: chapter })),
      },
      { name: 'askedTo', label: 'Asked to', placeholder: 'Mum, Grandad, the whole family…' },
      { name: 'answer', label: 'Answer', type: 'textarea', full: true, rows: 4, hint: 'Leave empty while the question is still open.' },
      { name: 'answeredByName', label: 'Answered by', placeholder: 'Name shown with the answer' },
    ],
    columns: [
      {
        key: 'prompt',
        label: 'Question',
        render: (item) => (
          <span className="adm-stack">
            <strong className="adm-primary-text">{item.prompt}</strong>
            <span className="adm-secondary-text">{item.chapter}{item.askedTo ? ` · ${item.askedTo}` : ''}</span>
          </span>
        ),
      },
      { key: 'familyName', label: 'Family' },
      {
        key: 'answered',
        label: 'Status',
        render: (item) => <AdminBadge tone={item.answered ? 'success' : 'neutral'}>{item.answered ? 'Answered' : 'Open'}</AdminBadge>,
      },
      { key: 'answeredByName', label: 'Answered by', render: (item) => item.answeredByName || '—' },
      { key: 'createdAt', label: 'Added', render: (item) => formatDate(item.createdAt) },
    ],
    defaults: (context) => ({
      familyId: context.families[0]?.value ?? '',
      createdById: context.users[0]?.value ?? '',
      prompt: '',
      chapter: chapters[0],
      askedTo: '',
      answer: '',
      answeredByName: '',
    }),
  },
};

export const resourceOrder = [
  'families',
  'users',
  'memories',
  'loved-ones',
  'albums',
  'timelines',
  'capsules',
  'library',
  'questions',
];

export const adminNav = [
  { section: 'Overview', items: [{ key: '', label: 'Dashboard', icon: HomeIcon }] },
  {
    section: 'Family records',
    items: [
      { key: 'families', label: 'Families', icon: FamilyIcon },
      { key: 'users', label: 'Users', icon: UsersIcon },
      { key: 'pipeline', label: 'Onboarding pipeline', icon: UsersIcon },
      { key: 'compliance', label: 'Compliance & DSAR', icon: ShieldIcon },
    ],
  },
  {
    section: 'Content',
    items: [
      { key: 'memories', label: 'Memories', icon: StoriesIcon },
      { key: 'loved-ones', label: 'Loved ones', icon: HeartIcon },
      { key: 'albums', label: 'Albums', icon: PhotosIcon },
      { key: 'timelines', label: 'Timelines', icon: TimelineIcon },
      { key: 'capsules', label: 'Capsules', icon: CapsuleIcon },
      { key: 'library', label: 'Library', icon: LibraryIcon },
      { key: 'questions', label: 'Questions', icon: QuestionIcon },
    ],
  },
  {
    section: 'Operations',
    items: [
      { key: 'payments', label: 'Payments', icon: CreditCardIcon },
      { key: 'billing', label: 'Subscriptions & revenue', icon: CreditCardIcon },
      { key: 'print-orders', label: 'Print orders', icon: BookIcon },
      { key: 'books', label: 'Memory books', icon: BookIcon },
      { key: 'storage', label: 'Storage', icon: LibraryIcon },
      { key: 'media', label: 'Media library', icon: LibraryIcon },
      { key: 'audit-log', label: 'Audit log', icon: ShieldIcon },
    ],
  },
  {
    section: 'Messaging & reports',
    items: [
      { key: 'campaigns', label: 'Campaigns & email log', icon: CreditCardIcon },
      { key: 'reportsched', label: 'Scheduled reports', icon: StoriesIcon },
      { key: 'localisation', label: 'Localisation', icon: LibraryIcon },
    ],
  },
  {
    section: 'Growth & trust',
    items: [
      { key: 'analytics', label: 'Analytics', icon: StoriesIcon },
      { key: 'moderation', label: 'Moderation', icon: ShieldIcon },
      { key: 'security', label: 'Security center', icon: ShieldIcon },
      { key: 'operations', label: 'Operations & team', icon: UsersIcon },
    ],
  },
];

export const adminPageTitles: Record<string, string> = {
  payments: 'Payments',
  billing: 'Subscriptions & revenue',
  'print-orders': 'Print orders',
  books: 'Memory books',
  storage: 'Storage',
  media: 'Media library',
  'audit-log': 'Audit log',
  campaigns: 'Campaigns & email log',
  reportsched: 'Scheduled reports',
  localisation: 'Localisation',
  analytics: 'Analytics',
  moderation: 'Moderation',
  security: 'Security center',
  operations: 'Operations & team',
  pipeline: 'Onboarding pipeline',
  compliance: 'Compliance & DSAR',
  families: 'Families',
  users: 'Users',
};
