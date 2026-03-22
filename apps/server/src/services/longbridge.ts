/**
 * @file longbridge.ts
 * @description LongBridge 服务层封装 - 从数据库读取密钥
 */
import { createLongBridgeClient, LongBridgeClient } from '../utils/longbridge-client.js';
import { PrismaClient } from '@prisma/client';
import { decrypt } from './crypto.js';

const prisma = new PrismaClient();
let client: LongBridgeClient | null = null;

// 从数据库读取密钥
async function getSecret(key: string, password: string): Promise<string | null> {
  try {
    const secret = await prisma.secret.findUnique({ where: { key } });
    if (!secret?.value) return null;
    return decrypt(secret.value, password);
  } catch (e) {
    console.error(`读取密钥失败 ${key}:`, e);
    return null;
  }
}

// 缓存密钥
let cachedSecrets: { appKey: string; appSecret: string; token: string } | null = null;
let cacheTime = 0;
const CACHE_DURATION = 60 * 1000; // 1分钟缓存

async function loadSecrets(): Promise<{ appKey: string; appSecret: string; token: string } | null> {
  const now = Date.now();
  if (cachedSecrets && now - cacheTime < CACHE_DURATION) {
    return cachedSecrets;
  }

  try {
    const [appKey, appSecret, token] = await Promise.all([
      getSecret('LONGBRIDGE_APP_KEY', 'LONGBRIDGE_APP_KEY'),
      getSecret('LONGBRIDGE_APP_SECRET', 'LONGBRIDGE_APP_SECRET'),
      getSecret('LONGBRIDGE_TOKEN', 'LONGBRIDGE_TOKEN'),
    ]);

    if (!appKey || !appSecret || !token) {
      console.warn('⚠️ LongBridge 密钥不完整');
      return null;
    }

    cachedSecrets = { appKey, appSecret, token };
    cacheTime = now;
    console.log('✅ LongBridge 密钥加载成功');
    return cachedSecrets;
  } catch (e) {
    console.error('加载 LongBridge 密钥失败:', e);
    return null;
  }
}

export async function getLongBridgeClientAsync(): Promise<LongBridgeClient | null> {
  const secrets = await loadSecrets();
  if (!secrets) return null;

  if (!client) {
    client = createLongBridgeClient({
      appKey: secrets.appKey,
      appSecret: secrets.appSecret,
      accessToken: secrets.token,
    });
  }
  return client;
}

export function getLongBridgeClient(): LongBridgeClient {
  if (!client) {
    // 同步版本返回空客户端，实际使用应调用 async 版本
    console.warn('LongBridge 客户端未初始化，请使用 getLongBridgeClientAsync()');
    throw new Error('LongBridge 未初始化');
  }
  return client;
}

export async function initLongBridge(): Promise<void> {
  const c = await getLongBridgeClientAsync();
  if (c) {
    await c.connect();
    console.log('✅ LongBridge 客户端已连接');
  } else {
    console.warn('⚠️ LongBridge 初始化失败：密钥未配置');
  }
}

export { LongBridgeClient };
export type { AccountInfo, PositionInfo, Quote, OrderRequest, OrderResult } from '@lianghua/longbridge-sdk';
