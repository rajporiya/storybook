import { io, type Socket } from 'socket.io-client';
import { getToken } from './api';

export type RealtimeDetail = { event: string; data: any };

const RELAYED_EVENTS = [
  'memory:created',
  'memory:updated',
  'memory:deleted',
  'voice:created',
  'voice:deleted',
  'guest:submitted',
  'wall:updated',
];

let socket: Socket | null = null;

/** One shared Socket.IO connection for the dashboard, authenticated with the JWT. */
export function connectRealtime(): Socket | null {
  const token = getToken();
  if (!token || typeof window === 'undefined') return null;
  if (socket?.connected) return socket;
  if (!socket) {
    socket = io({
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionDelay: 2000,
      reconnectionDelayMax: 8000,
    });
    for (const name of RELAYED_EVENTS) {
      socket.on(name, (data: unknown) => {
        window.dispatchEvent(
          new CustomEvent<RealtimeDetail>('storybook:realtime', { detail: { event: name, data } }),
        );
      });
    }
  } else {
    socket.auth = { token };
    socket.connect();
  }
  return socket;
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
}

export function getRealtimeSocket() {
  return socket;
}

/** Subscribe to one relayed realtime event (returns an unsubscribe function). */
export function onRealtime(event: string, handler: (data: any) => void): () => void {
  const listener = (e: Event) => {
    const detail = (e as CustomEvent<RealtimeDetail>).detail;
    if (detail?.event === event) handler(detail.data);
  };
  window.addEventListener('storybook:realtime', listener);
  return () => window.removeEventListener('storybook:realtime', listener);
}
