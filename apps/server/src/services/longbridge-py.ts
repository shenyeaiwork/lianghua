/**
 * @file longbridge-py.ts
 * @description LongBridge 服务层封装 - 使用 Python SDK 子进程
 * 修复：去掉假数据回退，API失败时明确报错；新增K线历史数据接口
 */
import { spawn } from 'child_process';
import { PrismaClient } from '@prisma/client';
import { decrypt } from './crypto.js';

const prisma = new PrismaClient();

// Python SDK 脚本路径
const LB_SCRIPT = '/root/lianghua/apps/server/scripts/lb_simple.py';

// 缓存密钥
let cachedSecrets: { appKey: string; appSecret: string; token: string } | null = null;
let cacheTime = 0;
const CACHE_DURATION = 60 * 1000; // 1分钟缓存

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

// 获取环境变量（传给Python子进程）
function getEnv(): Record<string, string> {
  const env: Record<string, string> = { ...process.env as Record<string, string> };
  if (cachedSecrets) {
    env.LONGBRIDGE_APP_KEY = cachedSecrets.appKey;
    env.LONGBRIDGE_APP_SECRET = cachedSecrets.appSecret;
    env.LONGBRIDGE_TOKEN = cachedSecrets.token;
  }
  return env;
}

// 调用 Python SDK
function callPython(cmd: string, ...args: string[]): Promise<any> {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [LB_SCRIPT, cmd, ...args], { env: getEnv() });
    let stdout = '';
    let stderr = '';
    
    proc.stdout.on('data', (data) => { stdout += data.toString(); });
    proc.stderr.on('data', (data) => { stderr += data.toString(); });
    
    proc.on('close', (code) => {
      if (code !== 0) {
        console.error('Python stderr:', stderr);
        reject(new Error(stderr || `Python exit code ${code}`));
        return;
      }
      
      try {
        const result = JSON.parse(stdout.trim());
        if (result.success) {
          resolve(result.data);
        } else {
          reject(new Error(result.error || 'Unknown error'));
        }
      } catch (e) {
        reject(new Error(`JSON parse error: ${stdout}`));
      }
    });
  });
}

export interface AccountInfo {
  accountNo: string;
  balance: number;
  available: number;
  currency: string;
  marketValue: number;
}

export interface PositionInfo {
  symbol: string;
  name: string;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  marketValue: number;
  floatPnl: number;
}

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  amount: number;
  timestamp: number;
}

export interface Candlestick {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  turnover: number;
}

let initialized = false;

export async function initLongBridge(): Promise<void> {
  if (initialized) return;
  
  try {
    const secrets = await loadSecrets();
    if (!secrets) {
      console.warn('⚠️ LongBridge 初始化失败：密钥未配置');
      return;
    }
    
    // 测试连接
    await callPython('quote', 'AAPL.US');
    console.log('✅ LongBridge Python SDK 已连接');
    initialized = true;
  } catch (e: any) {
    console.error('❌ LongBridge 初始化失败:', e.message);
  }
}

/**
 * 获取账户信息
 * 修复：API失败时明确报错，不再返回假数据
 */
export async function getAccount(): Promise<AccountInfo> {
  try {
    const secrets = await loadSecrets();
    if (!secrets) {
      throw new Error('LongBridge密钥未配置，无法获取账户信息');
    }

    const data = await callPython('account') as any[];
    if (data && data.length > 0) {
      const acc = data[0];
      return {
        accountNo: 'LB-' + (acc.currency || 'HKD'),
        balance: acc.total_cash || 0,
        available: acc.available_cash || 0,
        currency: acc.currency || 'HKD',
        marketValue: 0,
      };
    }
    throw new Error('账户数据为空');
  } catch (e: any) {
    console.error('❌ 获取账户信息失败:', e.message);
    throw new Error(`获取账户信息失败: ${e.message}`);
  }
}

/**
 * 获取持仓
 * 修复：API失败时明确报错
 */
export async function getPositions(): Promise<PositionInfo[]> {
  try {
    const secrets = await loadSecrets();
    if (!secrets) {
      throw new Error('LongBridge密钥未配置，无法获取持仓');
    }

    const data = await callPython('positions') as any[];
    if (data && data.length > 0) {
      return data.map((p: any) => ({
        symbol: p.symbol,
        name: p.symbol,
        quantity: p.quantity || 0,
        avgCost: p.average_cost || 0,
        currentPrice: p.current_price || 0,
        marketValue: p.market_value || 0,
        floatPnl: p.unrealized_pnl || 0,
      }));
    }
    return []; // 没有持仓是合法的，返回空数组
  } catch (e: any) {
    console.error('❌ 获取持仓失败:', e.message);
    throw new Error(`获取持仓失败: ${e.message}`);
  }
}

/**
 * 获取行情
 */
export async function getQuote(symbol: string): Promise<Quote | null> {
  try {
    const secrets = await loadSecrets();
    if (!secrets) {
      console.warn('⚠️ LongBridge密钥未配置，无法获取行情');
      return null;
    }

    const lbSymbol = symbol.includes('.') ? symbol : `${symbol}.US`;
    const data = await callPython('quote', lbSymbol) as any;
    if (data) {
      const price = data.last_done || 0;
      const prevClose = data.prev_close || price;
      const change = price - prevClose;
      const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0;
      
      return {
        symbol: data.symbol ? data.symbol.replace('.US', '') : symbol,
        name: data.symbol ? data.symbol.replace('.US', '') : symbol,
        price: price,
        change: change,
        changePercent: changePercent,
        open: data.open || price,
        high: data.high || price,
        low: data.low || price,
        volume: data.volume || 0,
        amount: data.turnover || 0,
        timestamp: Date.now(),
      };
    }
  } catch (e: any) {
    console.warn(`❌ 获取 ${symbol} 行情失败:`, e.message);
  }

  return null;
}

/**
 * ✅ 新增：获取K线历史数据
 * @param symbol 股票代码 (如 AAPL 或 AAPL.US)
 * @param period K线周期: 1m/5m/15m/30m/60m/day/week/month
 * @param count K线数量
 */
export async function getCandlesticks(symbol: string, period: string = 'day', count: number = 30): Promise<Candlestick[]> {
  try {
    const secrets = await loadSecrets();
    if (!secrets) {
      console.warn('⚠️ LongBridge密钥未配置，无法获取K线数据');
      return [];
    }

    const lbSymbol = symbol.includes('.') ? symbol : `${symbol}.US`;
    const data = await callPython('candlesticks', lbSymbol, period, String(count)) as any[];
    
    if (data && data.length > 0) {
      return data.map((c: any) => ({
        timestamp: c.timestamp || 0,
        open: c.open || 0,
        high: c.high || 0,
        low: c.low || 0,
        close: c.close || 0,
        volume: c.volume || 0,
        turnover: c.turnover || 0,
      }));
    }
    return [];
  } catch (e: any) {
    console.warn(`❌ 获取 ${symbol} K线失败:`, e.message);
    return [];
  }
}

export interface RealTradeParams {
  accountId: string;
  symbol: string;
  direction: 'buy' | 'sell';
  quantity: number;
  price: number;
}

export async function executeRealTrade(params: RealTradeParams): Promise<{ success: boolean; error?: string }> {
  try {
    const secrets = await loadSecrets();
    if (!secrets) {
      return { success: false, error: 'LongBridge密钥未配置，无法执行交易' };
    }

    const lbSymbol = params.symbol.includes('.') ? params.symbol : `${params.symbol}.US`;
    const price = params.price > 0 ? params.price : 0;

    const result = await callPython('order', params.direction, lbSymbol, String(params.quantity), String(price));

    if (result.success) {
      console.log(`✅ 实盘${params.direction === 'buy' ? '买入' : '卖出'} ${params.symbol} x${params.quantity} @ $${price || '市价'}`);
      return { success: true };
    } else {
      console.error(`❌ 实盘交易失败: ${result.error}`);
      return { success: false, error: result.error };
    }
  } catch (e: any) {
    console.error(`executeRealTrade error: ${e.message}`);
    return { success: false, error: e.message };
  }
}
