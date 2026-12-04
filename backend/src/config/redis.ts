import { Redis } from 'ioredis';
import { env } from './env.js';

export const redis = new Redis(env.redisUrl, {
  lazyConnect: true,
  retryStrategy: () => null,
});

let initialConnectionPending = true;

redis.on('error', (error) => {
  if (!initialConnectionPending) {
    console.warn('Redis error:', error);
  }
});

export async function connectRedis() {
  try {
    await redis.connect();
    console.log('Redis connected');
  } catch (e) {
    console.warn('Redis connection failed (continuing without cache):', e);
  } finally {
    initialConnectionPending = false;
  }
}
