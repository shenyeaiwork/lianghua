/**
 * @file redis.ts
 * @author Claude Code
 * @date 2026-03-21
 * @description Redis 客户端配置与连接管理
 */
import { createClient, RedisClientType } from 'redis';
import { env } from './env.js';

let redisClient: RedisClientType | null = null;

export async function getRedisClient(): Promise<RedisClientType> {
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }

  redisClient = createClient({
    socket: {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
    },
    password: env.REDIS_PASSWORD,
  });

  redisClient.on('error', (err) => console.error('Redis Client Error:', err));

  await redisClient.connect();
  return redisClient;
}

export async function closeRedis(): Promise<void> {
  if (redisClient && redisClient.isOpen) {
    await redisClient.quit();
    redisClient = null;
  }
}
