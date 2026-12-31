export const TOKEN_KEY = 'storybook.token';

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getToken() {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...options, headers });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (payload?.code === 'TRIAL_EXPIRED') {
      window.dispatchEvent(new Event('storybook-trial-expired'));
    }
    throw new ApiError(
      payload?.error ?? 'Something went wrong. Please try again.',
      response.status,
      typeof payload?.code === 'string' ? payload.code : undefined,
    );
  }
  return payload as T;
}

export async function updateFamilyRelation(memberId: string, relation: string) {
  return api<{ relations: Record<string, string> }>(`/family/relations/${encodeURIComponent(memberId)}`, {
    method: 'PUT',
    body: JSON.stringify({ relation }),
  });
}

export type Member = {
  id: string;
  name: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Member';
  joinedAt: string;
  initials: string;
};

export type MemoryComment = {
  id: string;
  name: string;
  body: string;
  createdAt: string;
  mine: boolean;
};

export type MemoryPerspective = {
  id: string;
  name: string;
  body: string;
  createdAt: string;
  mine: boolean;
};

export type VoiceVersion = {
  id: string;
  key: 'transcript' | 'polished' | 'narrative';
  text: string;
  ai: boolean;
  createdAt: string;
};

export type VoiceNote = {
  id: string;
  title: string;
  audio: string;
  mimeType: string;
  durationSec: number;
  transcript: string;
  versions: VoiceVersion[];
  linkedType: 'memory' | 'question' | 'lovedOne' | 'album' | 'capsule' | 'timeline' | 'none';
  linkedId: string | null;
  visibility: 'family' | 'private';
  ownerName: string;
  ownerId: string;
  mine: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Memory = {
  id: string;
  title: string;
  body: string;
  photos: string[];
  source: 'memory' | 'question';
  question: string;
  visibility?: 'family' | 'private';
  voiceNote?: VoiceNote | null;
  author: { id: string; name: string; initials: string };
  mine: boolean;
  hearts: string[];
  hearted: boolean;
  comments: MemoryComment[];
  perspectives: MemoryPerspective[];
  createdAt: string;
  updatedAt?: string;
};

export type Family = {
  id: string;
  name: string;
  plan: 'free' | 'premium';
  planStatus?: string | null;
  billingCycle?: 'lifetime' | 'monthly' | 'yearly' | null;
  planRenewsAt?: string | null;
  inviteCode: string;
  role: 'Owner' | 'Admin' | 'Member';
  createdAt: string;
};

export type TodayMoment = {
  id: string;
  name: string;
  relationship: string;
  event: 'birthday' | 'anniversary';
  photo: string;
};

export type StreakInfo = { current: number; longest: number; totalDays: number };

export type TrialStatus = {
  isPremium: boolean;
  expired: boolean;
  endsAt: string;
  daysLeft: number;
};

export type StorageSummary = {
  usedBytes: number;
  limitMb: number;
  limitBytes: number;
  planLimitMb: number;
  planLimitBytes: number;
  customLimit: boolean;
};

export type Overview = {
  family: Family;
  me: {
    id: string;
    name: string;
    email: string;
    initials: string;
    emailVerified?: boolean;
    twoFactorEnabled?: boolean;
    locale?: string;
  };
  members: Member[];
  relations: Record<string, string>;
  stats: {
    memories: number;
    lovedOnes: number;
    albums: number;
    photos: number;
    capsules: number;
    answers: number;
    voiceNotes?: number;
    streak?: StreakInfo;
  };
  storage: StorageSummary;
  question: { prompt: string; chapter: string; answered: boolean };
  latest: Memory[];
  onThisDay?: Memory[];
  todayMoments?: TodayMoment[];
  features?: Record<string, boolean>;
  trial?: TrialStatus;
};

export function formatStorageBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes >= 1024 ** 3) {
    const gb = bytes / 1024 ** 3;
    return `${gb >= 100 ? Math.round(gb) : gb.toFixed(gb >= 10 ? 1 : 2)} GB`;
  }
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(bytes >= 10 * 1024 ** 2 ? 0 : 1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${Math.round(bytes)} B`;
}

export function formatStorageLimitMb(mb: number) {
  if (!Number.isFinite(mb) || mb <= 0) return '0 MB';
  if (mb >= 1024 * 1024) {
    const tb = mb / (1024 * 1024);
    return `${Number.isInteger(tb) ? tb : tb.toFixed(2)} TB`;
  }
  if (mb >= 1024) {
    const gb = mb / 1024;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
  }
  return `${Math.round(mb)} MB`;
}

export type LovedOne = {
  id: string;
  name: string;
  relationship: string;
  birthDate: string;
  deathDate: string;
  photo: string;
  earlyYears: string;
  importantMoments: string;
  specialMemories: string;
  whoTheyAre: string;
  createdAt: string;
};

export type AlbumPhoto = { id: string; url: string; caption: string; date: string };
export type Album = { id: string; title: string; description: string; cover: string; photos: AlbumPhoto[]; createdAt: string };

export type TimelineEvent = { id: string; title: string; date: string; place: string; description: string; photo: string };
export type Timeline = { id: string; title: string; events: TimelineEvent[]; createdAt: string };

export type Capsule = {
  id: string;
  title: string;
  openAt: string;
  createdAt: string;
  locked: boolean;
  cover: string;
  letter: string;
  photos: string[];
  photoCount: number;
};

export type LibraryPhoto = { id: string; photo: string; caption: string; folder: string; createdAt: string };

export type BookStatus = 'compiling' | 'ready' | 'failed';
export type BookGroupBy = 'year' | 'author';

export type BookMemory = {
  title: string;
  body: string;
  author: string;
  date: string;
  timestamp: number;
  source: string;
  photos: string[];
};

export type BookChapter = {
  title: string;
  subtitle: string;
  intro: string;
  aiIntro: boolean;
  memories: BookMemory[];
};

export type BookQuestion = {
  prompt: string;
  answer: string;
  answeredBy: string;
  date: string;
};

export type BookPerson = {
  name: string;
  relationship: string;
  birthDate: string;
  deathDate: string;
  whoTheyAre: string;
  earlyYears: string;
  photo: string;
};

export type BookStats = {
  memories: number;
  chapters: number;
  questions: number;
  lovedOnes: number;
  photos: number;
  voiceNotes?: number;
};

export type BookVoiceNote = {
  id: string;
  title: string;
  speaker: string;
  date: string;
  transcript: string;
  audio: string;
};

export type BookSections = {
  title: string;
  subtitle: string;
  familyName: string;
  generatedAt: string;
  groupBy: BookGroupBy;
  foreword: string;
  aiForeword: boolean;
  chapters: BookChapter[];
  questions: BookQuestion[];
  lovedOnes: BookPerson[];
  voiceNotes?: BookVoiceNote[];
  members: string[];
  stats: BookStats;
};

export type MemoryBook = {
  id: string;
  title: string;
  subtitle: string;
  status: BookStatus;
  error: string;
  pages: number;
  fileSize: number;
  shared: boolean;
  shareToken: string;
  stats: BookStats | null;
  createdAt: string;
  updatedAt: string;
  sections?: BookSections | null;
};

export type PublicMemoryBook = {
  title: string;
  subtitle: string;
  status: BookStatus;
  pages: number;
  createdAt: string;
  sections: BookSections | null;
};

export type FamilyQuestion = {
  id: string;
  prompt: string;
  chapter: string;
  askedTo: string;
  answer: string;
  answeredByName: string;
  answeredAt: string | null;
  createdAt: string;
  mine: boolean;
};

export type QuestionChapter = { chapter: string; questions: string[] };
export type SearchResult = { type: string; title: string; subtitle: string; photo: string; href: string };

export type AppNotification = {
  id: string;
  type:
    | 'memory'
    | 'comment'
    | 'heart'
    | 'question'
    | 'capsule_open'
    | 'birthday'
    | 'member'
    | 'book'
    | 'chat'
    | 'guest'
    | 'wall'
    | 'story'
    | 'reminder'
    | 'system'
    | 'subscription'
    | 'milestone';
  title: string;
  body: string;
  link: string;
  read: boolean;
  actorName: string;
  createdAt: string;
};

export async function uploadMedia(input: {
  dataUrl: string;
  thumbDataUrl?: string;
  filename?: string;
  kind?: 'image' | 'audio' | 'video' | 'file';
  takenAt?: string;
  durationSec?: number;
  width?: number;
  height?: number;
}): Promise<{ asset: { id: string; url: string; mimeType: string; bytes: number; thumbUrl?: string; takenAt?: string | null }; url: string; deduped: boolean }> {
  return api('/media', { method: 'POST', body: JSON.stringify(input) });
}

export function mergeRealtimeMemory(local: Memory, incoming: Memory): Memory {
  const commentMine = new Map(local.comments.map((comment) => [comment.id, comment.mine]));
  const perspectiveMine = new Map(local.perspectives.map((entry) => [entry.id, entry.mine]));
  return {
    ...local,
    ...incoming,
    mine: local.mine,
    hearted: local.hearted,
    comments: (incoming.comments ?? []).map((comment) => ({ ...comment, mine: commentMine.get(comment.id) ?? comment.mine })),
    perspectives: (incoming.perspectives ?? []).map((entry) => ({ ...entry, mine: perspectiveMine.get(entry.id) ?? entry.mine })),
  };
}

export function relativeTime(value: string) {
  const date = new Date(value);
  const seconds = Math.max(1, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  if (days < 30) return `${Math.floor(days / 7)} ${Math.floor(days / 7) === 1 ? 'week' : 'weeks'} ago`;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDate(value: string, withYear = true) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) });
}

export function countdown(value: string) {
  const target = new Date(value).getTime();
  const diff = target - Date.now();
  if (diff <= 0) return 'Ready to open';
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  if (days > 0) return `${days} ${days === 1 ? 'day' : 'days'} to go`;
  if (hours > 0) return `${hours} ${hours === 1 ? 'hour' : 'hours'} to go`;
  return 'Opening soon';
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read that photo'));
    reader.readAsDataURL(file);
  });
}

export async function compressPhoto(file: File, maxSide = 1600, quality = 0.82): Promise<string> {
  const heic = /\.(heic|heif)$/i.test(file.name) || /hei[cf]/i.test(file.type);
  if (heic) return fileToDataUrl(file);

  try {
    const bitmap = await createImageBitmap(file);
    const longest = Math.max(bitmap.width, bitmap.height);
    const scale = Math.min(1, maxSide / longest);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      bitmap.close();
      return fileToDataUrl(file);
    }
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return fileToDataUrl(file);
  }
}

export async function preparePhotos(files: FileList | File[], limit = 10): Promise<string[]> {
  const accepted = Array.from(files)
    .filter((file) => file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name))
    .slice(0, limit);
  return Promise.all(accepted.map((file) => compressPhoto(file)));
}

export async function downloadBookPdf(book: { id: string; title: string }) {
  const token = getToken();
  const response = await fetch(`/api/family/books/${encodeURIComponent(book.id)}/pdf?download=1`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    let message = 'Could not download that book';
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) message = payload.error;
    } catch {
      // Keep the generic message if the server did not send JSON.
    }
    throw new ApiError(message, response.status);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = book.title
    .replace(/[^\w\s-]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
  link.href = url;
  link.download = `${slug || 'storybook'}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const avatarTones = ['#4f46e5', '#1e293b', '#334155', '#6366f1', '#64748b', '#4338ca'];

export function toneFor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 131 + seed.charCodeAt(i)) >>> 0;
  return avatarTones[hash % avatarTones.length];
}
