import Redis from "ioredis";

// Redis is explicitly optional (per spec). Every caller must go through
// these helpers rather than importing ioredis directly, so a missing
// REDIS_URL degrades to "no cache" instead of crashing the app.
const globalForRedis = globalThis as unknown as { redis?: Redis | null };

function createClient(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null, // never hang the request waiting on retries
  });
  client.on("error", () => {
    // Swallow — callers treat cache misses/errors as "no cache available".
  });
  return client;
}

const redis = globalForRedis.redis ?? createClient();
if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  if (!redis) return null;
  try {
    await redis.connect().catch(() => {});
    const raw = await redis.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 30): Promise<void> {
  if (!redis) return;
  try {
    await redis.connect().catch(() => {});
    await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    // best-effort cache; failures are non-fatal
  }
}
