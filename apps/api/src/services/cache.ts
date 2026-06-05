import { Redis } from "ioredis";
import { config } from "../config.js";

let redis: Redis | null | undefined;

export function getCacheClient() {
  if (!config.redisUrl) return null;
  if (redis !== undefined) return redis;

  redis = new Redis(config.redisUrl, {
    maxRetriesPerRequest: 1,
    lazyConnect: true
  });

  redis.on("error", (error: Error) => {
    console.warn("[redis] cache client error", error.message);
  });

  return redis;
}

export async function getCachedJson<T>(key: string) {
  const client = getCacheClient();
  if (!client) return null;
  try {
    if (client.status === "wait") await client.connect();
    const value = await client.get(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

export async function setCachedJson(key: string, value: unknown, seconds = 45) {
  const client = getCacheClient();
  if (!client) return;
  try {
    if (client.status === "wait") await client.connect();
    await client.set(key, JSON.stringify(value), "EX", seconds);
  } catch {
    // Cache failures should never block assessment generation.
  }
}

export async function invalidateCache(key: string) {
  const client = getCacheClient();
  if (!client) return;
  try {
    if (client.status === "wait") await client.connect();
    await client.del(key);
  } catch {
    // best effort
  }
}
