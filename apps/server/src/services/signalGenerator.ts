/**
 * @file signalGenerator.ts
 * @description 信号生成器服务
 */

import { PrismaClient, Signal, Strategy } from '@prisma/client';
import { gridStrategy } from './strategies/gridStrategy.js';
import { momentumStrategy } from './strategies/momentumStrategy.js';
import { rsiStrategy } from './strategies/rsiStrategy.js';

const prisma = new PrismaClient();

// 策略注册表
const STRATEGIES = {
  grid: {
    name: '网格交易',
    generate: gridStrategy.generate,
  },
  momentum: {
    name: '动量突破',
    generate: momentumStrategy.generate,
  },
  rsi: {
    name: 'RSI超买超卖',
    generate: rsiStrategy.generate,
  },
};

export type SignalType = 'grid' | 'momentum' | 'rsi';
export type Direction = 'buy' | 'sell';

export interface SignalResult {
  symbol: string;
  direction: Direction;
  strength: number;
  price: number;
  reason: string;
  strategy: SignalType;
  expiresAt: Date;
  metadata: Record<string, any>;
}

export interface GenerateParams {
  symbols?: string[];  // 指定标的，为空则扫描所有持仓
  strategies?: SignalType[];
}

/**
 * 生成交易信号
 */
export async function generateSignals(params: GenerateParams = {}): Promise<Signal[]> {
  const { symbols = ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN'], strategies = ['grid', 'momentum', 'rsi'] } = params;

  const results: Signal[] = [];

  for (const symbol of symbols) {
    for (const strategyType of strategies) {
      const strategy = STRATEGIES[strategyType];
      if (!strategy) continue;

      try {
        // 获取行情数据（模拟）
        const currentPrice = await getMockPrice(symbol);
        const history = await getMockHistory(symbol);

        // 生成信号
        const signals = strategy.generate({
          symbol,
          price: currentPrice,
          history,
          params: getDefaultParams(strategyType),
        });

        // 存储信号到数据库
        for (const signal of signals) {
          const dbSignal = await prisma.signal.create({
            data: {
              strategyId: await getOrCreateStrategy(strategyType),
              symbol: signal.symbol,
              direction: signal.direction,
              strength: signal.strength,
              price: signal.price,
              status: 'pending',
              expiresAt: signal.expiresAt,
              reason: signal.reason,
              metadata: signal.metadata as any,
            },
          });
          results.push(dbSignal);
        }
      } catch (error) {
        console.error(`生成信号失败 [${symbol}/${strategyType}]:`, error);
      }
    }
  }

  return results;
}

/**
 * 获取信号列表
 */
export async function getSignals(options: {
  status?: string;
  strategyId?: string;
  symbol?: string;
  limit?: number;
} = {}): Promise<Signal[]> {
  const { status, strategyId, symbol, limit = 50 } = options;

  return prisma.signal.findMany({
    where: {
      ...(status && { status }),
      ...(strategyId && { strategyId }),
      ...(symbol && { symbol }),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
}

/**
 * 执行信号
 */
export async function executeSignal(signalId: string): Promise<Signal> {
  const signal = await prisma.signal.findUnique({ where: { id: signalId } });
  if (!signal) throw new Error('信号不存在');

  if (signal.status !== 'pending') {
    throw new Error(`信号状态不是pending，当前状态: ${signal.status}`);
  }

  // TODO: 调用风控检查
  // TODO: 调用 LongPort 下单

  return prisma.signal.update({
    where: { id: signalId },
    data: {
      status: 'executed',
      executedAt: new Date(),
    },
  });
}

/**
 * 取消信号
 */
export async function cancelSignal(signalId: string): Promise<Signal> {
  return prisma.signal.update({
    where: { id: signalId },
    data: { status: 'cancelled' },
  });
}

// ============ 内部函数 ============

async function getOrCreateStrategy(type: SignalType): Promise<string> {
  const strategy = await prisma.strategy.findFirst({ where: { type } });
  if (strategy) return strategy.id;

  return (await prisma.strategy.create({
    data: {
      name: STRATEGIES[type].name,
      type,
      description: `${STRATEGIES[type].name}策略`,
      status: 'inactive',
      params: getDefaultParams(type),
    },
  })).id;
}

function getDefaultParams(type: SignalType): any {
  switch (type) {
    case 'grid':
      return { gridRange: 0.05, gridLevels: 10, positionSize: 100 };
    case 'momentum':
      return { period: 20, confirmBars: 1 };
    case 'rsi':
      return { period: 14, oversold: 30, overbought: 70 };
    default:
      return {};
  }
}

// 模拟价格数据
async function getMockPrice(symbol: string): Promise<number> {
  const mockPrices: Record<string, number> = {
    NVDA: 887.86,
    AAPL: 178.41,
    MSFT: 389.07,
    GOOGL: 175.50,
    AMZN: 195.80,
  };
  return mockPrices[symbol] || 100;
}

// 模拟历史数据
async function getMockHistory(symbol: string): Promise<number[]> {
  const base = await getMockPrice(symbol);
  const history: number[] = [];
  for (let i = 0; i < 30; i++) {
    history.push(base * (0.95 + Math.random() * 0.1));
  }
  return history;
}
