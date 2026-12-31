export const ADMIN_TOKEN_KEY = 'zippix.admin.token';

export class AdminApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
  }
}

export function getAdminToken() {
  return window.localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string) {
  window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken() {
  window.localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export async function adminApi<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`/api/admin${path}`, { ...options, headers });
  } catch {
    throw new AdminApiError('Could not reach the server. Check the backend and try again.', 0);
  }

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new AdminApiError(payload?.error ?? 'Something went wrong. Please try again.', response.status);
  }
  return payload as T;
}

export type AdminProfile = {
  name: string;
  email: string;
  id?: string;
  role?: string;
  roleLabel?: string;
  permissions?: Record<string, string>;
  twoFactorEnabled?: boolean;
};

export type AdminRecord = Record<string, any>;

export type AdminListResponse = {
  items: AdminRecord[];
};

export type AdminOverview = {
  counts: {
    users: number;
    families: number;
    memories: number;
    lovedOnes: number;
    albums: number;
    timelines: number;
    capsules: number;
    libraryPhotos: number;
    questions: number;
    answeredQuestions: number;
  };
  storage: { usedBytes: number };
  plans: { free: number; premium: number };
  growth: { label: string; users: number; families: number; memories: number }[];
  recentFamilies: AdminRecord[];
  recentUsers: AdminRecord[];
  recentMemories: AdminRecord[];
};

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'A';
}

export function formatDate(value?: string | null, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function formatDateTime(value?: string | null) {
  return formatDate(value, true);
}

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes >= 1024 ** 4) {
    const tb = bytes / 1024 ** 4;
    return `${Number.isInteger(tb) ? tb : tb.toFixed(2)} TB`;
  }
  if (bytes >= 1024 ** 3) {
    const gb = bytes / 1024 ** 3;
    return `${gb >= 100 ? Math.round(gb) : gb.toFixed(gb >= 10 ? 1 : 2)} GB`;
  }
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(bytes >= 10 * 1024 ** 2 ? 0 : 1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${Math.round(bytes)} B`;
}

export function formatLimitMb(mb: number) {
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

export function formatMoney(amountSmallestUnit: number, currency = 'INR') {
  const amount = (Number(amountSmallestUnit) || 0) / 100;
  try {
    return amount.toLocaleString(currency === 'INR' ? 'en-IN' : undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    });
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function timeAgo(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const seconds = Math.max(1, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return formatDate(value);
}
