/**
 * @file longbridge.ts
 * @author Claude Code
 * @date 2026-03-21
 * @description LongBridge 服务层封装
 */
import { createLongBridgeClient, LongBridgeClient } from '../utils/longbridge-client.js';

let client: LongBridgeClient | null = null;

export function getLongBridgeClient(): LongBridgeClient {
  if (!client) {
    client = createLongBridgeClient({
      appKey: process.env.LONGBRIDGE_APP_KEY || '',
      appSecret: process.env.LONGBRIDGE_APP_SECRET || '',
      accessToken: process.env.LONGBRIDGE_TOKEN,
    });
  }
  return client;
}

export async function initLongBridge(): Promise<void> {
  const c = getLongBridgeClient();
  await c.connect();
}

export { LongBridgeClient };
export type { AccountInfo, PositionInfo, Quote, OrderRequest, OrderResult } from '@lianghua/longbridge-sdk';
