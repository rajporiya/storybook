import { env } from '../config/env.js';

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type AiProvider = 'openai' | 'gemini';

export function aiProvider(): AiProvider | null {
  if (env.openaiApiKey) return 'openai';
  if (env.geminiApiKey) return 'gemini';
  return null;
}

export function aiUnavailableMessage() {
  return 'The AI assistant is not configured yet. Add OPENAI_API_KEY (or GEMINI_API_KEY) to backend/.env and restart the server.';
}

/**
 * Read `data:` lines from an SSE response body. Both OpenAI and Gemini speak
 * the same event-stream framing, which lets one parser serve both providers.
 */
async function* sseData(body: NonNullable<Response['body']>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dataOf = (line: string) => {
    if (!line.startsWith('data:')) return '';
    const data = line.slice(5).trim();
    return data && data !== '[DONE]' ? data : '';
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n/g, '\n');
      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        const data = dataOf(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (data) yield data;
        newline = buffer.indexOf('\n');
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      for (const line of buffer.split('\n')) {
        const data = dataOf(line);
        if (data) yield data;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

async function providerError(response: Response, provider: string) {
  let detail = '';
  try {
    const raw = await response.text();
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string } };
      detail = parsed.error?.message ?? raw;
    } catch {
      detail = raw;
    }
  } catch {
    // Keep the generic message when the body cannot be read.
  }
  const suffix = detail ? ` ${detail.replace(/\s+/g, ' ').slice(0, 240)}` : '';
  return new Error(`${provider} could not complete that request right now.${suffix}`);
}

async function* openaiStream(messages: ChatMessage[], signal?: AbortSignal): AsyncGenerator<string> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: env.openaiModel,
      messages,
      temperature: 0.75,
      stream: true,
    }),
    signal,
  });

  if (!response.ok || !response.body) throw await providerError(response, 'OpenAI');
  const stream = response.body;

  for await (const data of sseData(stream)) {
    try {
      const payload = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> };
      const text = payload.choices?.[0]?.delta?.content;
      if (text) yield text;
    } catch {
      // Ignore keep-alive or malformed chunks.
    }
  }
}

function toGeminiContents(messages: ChatMessage[]) {
  return messages
    .filter((message) => message.role !== 'system')
    .map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }));
}

async function* geminiStream(messages: ChatMessage[], signal?: AbortSignal): AsyncGenerator<string> {
  const system = messages
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n\n');

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}` +
    `:streamGenerateContent?alt=sse&key=${encodeURIComponent(env.geminiApiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents: toGeminiContents(messages),
      generationConfig: { temperature: 0.75, maxOutputTokens: 2048 },
    }),
    signal,
  });

  if (!response.ok || !response.body) throw await providerError(response, 'Gemini');
  const stream = response.body;

  for await (const data of sseData(stream)) {
    try {
      const payload = JSON.parse(data) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text =
        payload.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? '')
          .join('') ?? '';
      if (text) yield text;
    } catch {
      // Ignore keep-alive or malformed chunks.
    }
  }
}

/** Stream a chat completion from whichever provider is configured. */
export async function* streamChat(messages: ChatMessage[], signal?: AbortSignal): AsyncGenerator<string> {
  const provider = aiProvider();
  if (provider === 'openai') {
    yield* openaiStream(messages, signal);
    return;
  }
  if (provider === 'gemini') {
    yield* geminiStream(messages, signal);
    return;
  }
  throw new Error(aiUnavailableMessage());
}

/** Collect a full completion when a streaming UI is not needed. */
export async function completeChat(messages: ChatMessage[], signal?: AbortSignal) {
  let text = '';
  for await (const chunk of streamChat(messages, signal)) text += chunk;
  return text.trim();
}
