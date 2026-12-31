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

export function aiEmbeddingModel() {
  const provider = aiProvider();
  return provider === 'openai' ? env.openaiEmbeddingModel : provider === 'gemini' ? env.geminiEmbeddingModel : '';
}

function cleanBase64(dataUrl: string) {
  const match = /^data:([^;]+);base64,([\s\S]+)$/i.exec(String(dataUrl ?? '').trim());
  if (!match) return null;
  return { mimeType: match[1].toLowerCase(), base64: match[2].replace(/\s+/g, '') };
}

/**
 * Transcribe a voice note using whichever AI provider is configured.
 * OpenAI uses the audio transcriptions endpoint; Gemini uses inline audio.
 */
export async function transcribeAudio(input: {
  audio: string;
  mimeType?: string;
  prompt?: string;
  signal?: AbortSignal;
}): Promise<{ text: string; provider: AiProvider }> {
  const provider = aiProvider();
  if (!provider) throw new Error(aiUnavailableMessage());
  const parsed = cleanBase64(input.audio);
  const mimeType = input.mimeType || parsed?.mimeType || 'audio/webm';
  const base64 = parsed?.base64 ?? '';
  if (!base64) throw new Error('The recording could not be read. Please record it again.');

  const instruction = [
    input.prompt ? `Question being answered: ${input.prompt}` : '',
    'Transcribe this family voice recording faithfully in its original language.',
    'Use natural punctuation and paragraph breaks. Do not add commentary or translate.',
  ]
    .filter(Boolean)
    .join(' ');

  if (provider === 'openai') {
    const buffer = Buffer.from(base64, 'base64');
    const form = new FormData();
    const extension = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('mpeg') ? 'mp3' : mimeType.includes('ogg') ? 'ogg' : 'webm';
    form.append('file', new Blob([buffer], { type: mimeType }), `voice-note.${extension}`);
    form.append('model', env.openaiTranscribeModel);
    form.append('response_format', 'json');
    if (input.prompt) form.append('prompt', input.prompt.slice(0, 200));

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.openaiApiKey}` },
      body: form,
      signal: input.signal,
    });
    if (!response.ok) throw await providerError(response, 'OpenAI');
    const payload = (await response.json()) as { text?: string };
    const text = String(payload.text ?? '').trim();
    if (!text) throw new Error('The recording was empty — please try speaking a little longer.');
    return { text, provider };
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiTranscribeModel)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: instruction }, { inlineData: { mimeType, data: base64 } }],
          },
        ],
        generationConfig: { temperature: 0.1, maxOutputTokens: 2048 },
      }),
      signal: input.signal,
    },
  );
  if (!response.ok) throw await providerError(response, 'Gemini');
  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = (payload.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  if (!text) throw new Error('The recording was empty — please try speaking a little longer.');
  return { text, provider };
}

/** Embed one or more texts for semantic archive search. Returns vectors in input order. */
export async function embedTexts(texts: string[], signal?: AbortSignal): Promise<number[][]> {
  const provider = aiProvider();
  if (!provider) throw new Error(aiUnavailableMessage());
  const inputs = texts.map((text) => text.trim().slice(0, 6000) || ' ').slice(0, 64);
  if (!inputs.length) return [];

  if (provider === 'openai') {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.openaiApiKey}` },
      body: JSON.stringify({ model: env.openaiEmbeddingModel, input: inputs }),
      signal,
    });
    if (!response.ok) throw await providerError(response, 'OpenAI');
    const payload = (await response.json()) as { data?: Array<{ embedding?: number[]; index?: number }> };
    const rows = [...(payload.data ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    return rows.map((row) => row.embedding ?? []);
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiEmbeddingModel)}:batchEmbedContents?key=${encodeURIComponent(env.geminiApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: inputs.map((text) => ({
          model: `models/${env.geminiEmbeddingModel}`,
          content: { parts: [{ text }] },
        })),
      }),
      signal,
    },
  );
  if (!response.ok) throw await providerError(response, 'Gemini');
  const payload = (await response.json()) as { embeddings?: Array<{ values?: number[] }> };
  return (payload.embeddings ?? []).map((row) => row.values ?? []);
}
