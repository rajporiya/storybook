import { Redis } from 'ioredis';
import { env } from './env.js';

export const redis = new Redis(env.redisUrl, { lazyConnect: true });

export async function connectRedis() {
  try {
    await redis.connect();
    console.log('Redis connected');
  } catch (e) {
    console.warn('Redis connection failed (continuing without cache):', e);
  }
}
