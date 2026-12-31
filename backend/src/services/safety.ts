import { env } from '../config/env.js';

/** Small deterministic blocklist that runs even when no AI provider is configured. */
const BLOCKED = [
  'child porn',
  'csam',
  'kill yourself',
  'terrorist attack',
  'credit card number',
  'social security number',
];

export type ModerationResult = { ok: boolean; reason: string };

export async function moderateText(text: string): Promise<ModerationResult> {
  const raw = String(text ?? '');
  const lower = raw.toLowerCase();
  for (const term of BLOCKED) {
    if (lower.includes(term)) return { ok: false, reason: 'This content looks unsafe to publish.' };
  }

  if (env.openaiApiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/moderations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.openaiApiKey}` },
        body: JSON.stringify({ model: 'omni-moderation-latest', input: raw.slice(0, 4000) }),
      });
      if (response.ok) {
        const payload = (await response.json()) as { results?: Array<{ flagged?: boolean; categories?: Record<string, boolean> }> };
        const flagged = payload.results?.[0]?.flagged;
        if (flagged) return { ok: false, reason: 'This content was flagged by our safety check.' };
      }
    } catch {
      // Moderation is best-effort when the provider is unreachable.
    }
  }
  return { ok: true, reason: '' };
}

/** Screen uploaded images with OpenAI's multimodal moderation model when configured. */
export async function moderateImages(images: string[]): Promise<ModerationResult> {
  const list = (images ?? []).filter((image) => typeof image === 'string' && image.startsWith('data:image/')).slice(0, 4);
  if (!list.length || !env.openaiApiKey) return { ok: true, reason: '' };
  try {
    const response = await fetch('https://api.openai.com/v1/moderations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.openaiApiKey}` },
      body: JSON.stringify({
        model: 'omni-moderation-latest',
        input: list.map((url) => ({ type: 'image_url', image_url: { url } })),
      }),
    });
    if (!response.ok) return { ok: true, reason: '' };
    const payload = (await response.json()) as { results?: Array<{ flagged?: boolean }> };
    if ((payload.results ?? []).some((result) => result.flagged)) {
      return { ok: false, reason: 'One of these images was flagged by our safety check.' };
    }
  } catch {
    // Image screening is best-effort.
  }
  return { ok: true, reason: '' };
}

/** Basic in-memory rate limiter (per key), without an external dependency. */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [bucketKey, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(bucketKey);
      }
    }
    return true;
  }
  bucket.count += 1;
  return bucket.count <= max;
}
