import { getToken } from './api';

export type AiStreamHandlers = {
  onStart?: (data: Record<string, unknown>) => void;
  onDelta?: (text: string) => void;
  onDone?: () => void;
};

/**
 * POST to an AI endpoint and consume its Server-Sent Events stream.
 *
 * `EventSource` can only do GET requests, so this uses `fetch` with a streamed
 * body instead — same SSE framing, but it can send the draft and our JWT.
 */
export async function streamAi(
  path: string,
  payload: unknown,
  handlers: AiStreamHandlers = {},
  signal?: AbortSignal,
) {
  const token = getToken();
  const response = await fetch(`/api/ai${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload ?? {}),
    signal,
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? 'The AI assistant is unavailable right now.');
  }
  if (!response.body) throw new Error('The AI assistant did not return a response.');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let failure = '';

  const handleFrame = (frame: string) => {
    let event = 'message';
    const dataLines: string[] = [];

    for (const line of frame.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }

    if (!dataLines.length) return;
    const raw = dataLines.join('\n');
    if (!raw) return;

    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }

    if (event === 'delta') {
      const text = (data as { text?: unknown }).text;
      if (typeof text === 'string') handlers.onDelta?.(text);
    } else if (event === 'start') {
      handlers.onStart?.(data as Record<string, unknown>);
    } else if (event === 'done') {
      handlers.onDone?.();
    } else if (event === 'error') {
      const message = (data as { error?: unknown }).error;
      failure = typeof message === 'string' ? message : 'The AI assistant stopped unexpectedly.';
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n/g, '\n');

      let boundary = buffer.indexOf('\n\n');
      while (boundary >= 0) {
        handleFrame(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');
      }
    }

    buffer += decoder.decode();
    buffer = buffer.replace(/\r\n/g, '\n');
    if (buffer.trim()) handleFrame(buffer);
  } finally {
    reader.releaseLock();
  }

  if (failure) throw new Error(failure);
}
