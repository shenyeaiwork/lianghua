/**
 * @file marketDataProvider.ts
 * @description 多源行情提供者 - LongBridge优先，Yahoo Finance降级，缓存兜底
 * 修复：行情获取失败不再导致信号生成为0
 */
import { spawn } from 'child_process';
import { PrismaClient } from '@prisma/client';
import { decrypt } from './crypto.js';

const prisma = new PrismaClient();

// ==================== 配置 ====================
const LB_SCRIPT = '/root/lianghua/apps/server/scripts/lb_simple.py';
const YAHOO_SCRIPT = '/root/lianghua/apps/server/scripts/yahoo_quote.py';
const MARKET_SYMBOLS = ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'TSLA', 'AMZN'];
const CACHE_DURATION_MS = 30 * 1000; // 30秒缓存

// ==================== 密钥管理 ====================
let cachedSecrets: { appKey: string; appSecret: string; token: string } | null = null;
let cacheTime = 0;

async function getSecret(key: string): Promise<string | null> {
  try {
    const secret = await prisma.secret.findUnique({ where: { key } });
    if (!secret?.value) return null;
    // 每个 secret 用自己的 key 名作为解密密码
    return decrypt(secret.value, key);
  } catch { return null; }
}

async function loadSecrets(): Promise<typeof cachedSecrets> {
  const now = Date.now();
  if (cachedSecrets && now - cacheTime < 60 * 1000) return cachedSecrets;
  try {
    const [appKey, appSecret, token] = await Promise.all([
      getSecret('LONGBRIDGE_APP_KEY'),
      getSecret('LONGBRIDGE_APP_SECRET'),
      getSecret('LONGBRIDGE_TOKEN'),
    ]);
    if (appKey && appSecret && token) {
      cachedSecrets = { appKey, appSecret, token };
      cacheTime = now;
    }
  } catch {}
  return cachedSecrets;
}

// 注意: longbridge CLI 有自己的 token 管理，不需要通过 env 传递
function getEnv(): Record<string, string> {
  return { ...process.env } as Record<string, string>;
}

// ==================== 底层调用 ====================

function callPython(script: string, cmd: string, ...args: string[]): Promise<any> {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [script, cmd, ...args], { env: getEnv() });
    let stdout = '', stderr = '';
    proc.stdout.on('data', d => stdout += d.toString());
    proc.stderr.on('data', d => stderr += d.toString());
    proc.on('close', code => {
      if (code !== 0) { reject(new Error(stderr || `exit ${code}`)); return; }
      try { resolve(JSON.parse(stdout.trim())); }
      catch { reject(new Error(`JSON error: ${stdout}`)); }
    });
  });
}

async function lbGetQuote(symbol: string): Promise<Quote | null> {
  try {
    const secrets = await loadSecrets();
    if (!secrets) return null;
    const lbSymbol = symbol.includes('.') ? symbol : `${symbol}.US`;
    const data = await callPython(LB_SCRIPT, 'quote', lbSymbol) as any;
    if (!data) return null;
    const price = data.last_done || 0;
    const prevClose = data.prev_close || price;
    return {
      symbol: (data.symbol || symbol).replace('.US', ''),
      name: (data.symbol || symbol).replace('.US', ''),
      price,
      change: price - prevClose,
      changePercent: prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0,
      open: data.open || price,
      high: data.high || price,
      low: data.low || price,
      volume: data.volume || 0,
      amount: data.turnover || 0,
      timestamp: Date.now(),
    };
  } catch { return null; }
}

async function yahooGetQuote(symbol: string): Promise<Quote | null> {
  try {
    const data = await callPython(YAHOO_SCRIPT, 'quote', symbol) as any;
    if (!data?.success) return null;
    const d = data.data;
    const price = d.last_done || 0;
    const prevClose = d.prev_close || price;
    return {
      symbol: d.symbol || symbol,
      name: d.symbol || symbol,
      price,
      change: price - prevClose,
      changePercent: prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0,
      open: d.open || price,
      high: d.high || price,
      low: d.low || price,
      volume: d.volume || 0,
      amount: d.turnover || 0,
      timestamp: Date.now(),
    };
  } catch { return null; }
}

// ==================== 缓存层 ====================
interface CacheEntry { quote: Quote; time: number; source: string; }
const priceCache = new Map<string, CacheEntry>();

function getCached(symbol: string): Quote | null {
  const entry = priceCache.get(symbol);
  if (entry && Date.now() - entry.time < CACHE_DURATION_MS) {
    return entry.quote;
  }
  return null;
}

function setCached(symbol: string, quote: Quote, source: string) {
  priceCache.set(symbol, { quote, time: Date.now(), source });
}

// ==================== 公开接口 ====================

export interface Quote {
  symbol: string; name: string; price: number;
  change: number; changePercent: number;
  open: number; high: number; low: number;
  volume: number; amount: number; timestamp: number;
}

export interface Candlestick {
  timestamp: number; open: number; high: number; low: number;
  close: number; volume: number; turnover: number;
}

/**
 * 获取单个股票行情 - 多源自动切换
 * 优先级: LongBridge → Yahoo Finance → 缓存
 */
export async function getQuote(symbol: string): Promise<Quote | null> {
  // 1. 先查缓存
  const cached = getCached(symbol);
  if (cached) return cached;

  // 2. 尝试 LongBridge
  const lbQuote = await lbGetQuote(symbol);
  if (lbQuote && lbQuote.price > 0) {
    setCached(symbol, lbQuote, 'longbridge');
    return lbQuote;
  }

  // 3. 降级到 Yahoo Finance
  console.warn(`[MarketData] LongBridge 获取 ${symbol} 失败，尝试 Yahoo Finance...`);
  const yahooQuote = await yahooGetQuote(symbol);
  if (yahooQuote && yahooQuote.price > 0) {
    setCached(symbol, yahooQuote, 'yahoo');
    console.log(`[MarketData] ✅ ${symbol} 从 Yahoo Finance 获取成功: $${yahooQuote.price.toFixed(2)}`);
    return yahooQuote;
  }

  // 4. 返回过期缓存（总比没有强）
  const staleCache = priceCache.get(symbol);
  if (staleCache) {
    console.warn(`[MarketData] ⚠️ ${symbol} 使用过期缓存: $${staleCache.quote.price.toFixed(2)}`);
    return staleCache.quote;
  }

  console.error(`[MarketData] ❌ ${symbol} 所有行情源均失败`);
  return null;
}

/**
 * 批量获取行情
 */
export async function getQuotes(symbols: string[]): Promise<Map<string, Quote>> {
  const results = new Map<string, Quote>();
  await Promise.all(
    symbols.map(async (sym) => {
      const q = await getQuote(sym);
      if (q) results.set(sym, q);
    })
  );
  return results;
}

/**
 * 获取K线数据 - 优先 LongBridge CLI，备用 Yahoo Finance
 */
export async function getCandlesticks(symbol: string, period: string = 'day', count: number = 30): Promise<Candlestick[]> {
  // 1. 优先: LongBridge CLI
  try {
    const data = await callPython(LB_SCRIPT, 'candlesticks', symbol, period, String(count)) as any;
    if (data?.success && Array.isArray(data.data)) {
      console.log(`[MarketData] ✅ ${symbol} K线 ${data.data.length}根 (${data.source || 'longbridge'})`);
      return data.data.map((c: any) => ({
        timestamp: c.timestamp || 0,
        open: c.open || 0, high: c.high || 0, low: c.low || 0,
        close: c.close || 0, volume: c.volume || 0, turnover: c.turnover || 0,
      }));
    }
    console.warn(`[MarketData] ⚠️ ${symbol} LongBridge K线失败，尝试 Yahoo...`);
  } catch {}

  // 2. 备用: Yahoo Finance
  try {
    const data = await callPython(YAHOO_SCRIPT, 'candlesticks', symbol, period, String(count)) as any;
    if (data?.success && Array.isArray(data.data)) {
      return data.data.map((c: any) => ({
        timestamp: c.timestamp || 0,
        open: c.open || 0, high: c.high || 0, low: c.low || 0,
        close: c.close || 0, volume: c.volume || 0, turnover: c.turnover || 0,
      }));
    }
  } catch {}
  return [];
}

/**
 * 获取缓存统计
 */
export function getCacheStats() {
  const now = Date.now();
  const stats: Record<string, { price: number; age: number; source: string }> = {};
  for (const [sym, entry] of priceCache) {
    stats[sym] = { price: entry.quote.price, age: Math.round((now - entry.time) / 1000), source: entry.source };
  }
  return stats;
}

export async function initMarketData(): Promise<void> {
  console.log('[MarketData] 初始化行情数据服务...');
  await loadSecrets();
  // 预热：获取所有标的行情
  const quotes = await getQuotes(MARKET_SYMBOLS);
  console.log(`[MarketData] ✅ 预热完成，已缓存 ${quotes.size} 个标的`);
}
