/**
 * @file autoExecutor.ts
 * @description 自动化执行服务
 */

import { PrismaClient, Signal } from '@prisma/client';
import { checkRisk } from './riskChecker.js';
import { getLongBridgeClient } from './longbridge.js';

const prisma = new PrismaClient();

export interface AutoExecuteConfig {
  enabled: boolean;           // 是否启用自动执行
  maxAutoExecutePerDay: number; // 每日最大自动执行次数
  minStrengthThreshold: number;  // 最小信号强度阈值
  confirmRequired: boolean;      // 是否需要确认
  strategies: {
    grid: boolean;
    momentum: boolean;
    rsi: boolean;
  };
}

export const DEFAULT_CONFIG: AutoExecuteConfig = {
  enabled: true,
  maxAutoExecutePerDay: 5,
  minStrengthThreshold: 0.7,
  confirmRequired: false,
  strategies: {
    grid: true,
    momentum: true,
    rsi: true,
  },
};

/**
 * 处理待执行信号
 */
export async function processPendingSignals(config: AutoExecuteConfig = DEFAULT_CONFIG): Promise<{
  processed: number;
  executed: number;
  skipped: number;
  failed: number;
  errors: string[];
}> {
  const result = {
    processed: 0,
    executed: 0,
    skipped: 0,
    failed: 0,
    errors: [] as string[],
  };

  if (!config.enabled) {
    result.errors.push('自动执行已禁用');
    return result;
  }

  // 获取今日已自动执行次数
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayAutoExecutions = await prisma.signal.count({
    where: {
      status: 'executed',
      executedAt: { gte: today },
      metadata: { path: ['auto'], equals: true },
    },
  });

  if (todayAutoExecutions >= config.maxAutoExecutePerDay) {
    result.errors.push(`今日自动执行次数已达上限 (${config.maxAutoExecutePerDay})`);
    return result;
  }

  // 获取待执行信号
  const pendingSignals = await prisma.signal.findMany({
    where: {
      status: 'pending',
      expiresAt: { gt: new Date() },
    },
    include: {
      strategy: true,
    },
    orderBy: { strength: 'desc' },
  });

  for (const signal of pendingSignals) {
    result.processed++;

    // 检查是否超过今日限制
    if (result.executed + todayAutoExecutions >= config.maxAutoExecutePerDay) {
      result.skipped++;
      continue;
    }

    // 检查策略是否启用
    if (signal.strategy && !config.strategies[signal.strategy.type as keyof typeof config.strategies]) {
      result.skipped++;
      continue;
    }

    // 检查信号强度
    const strength = Number(signal.strength);
    if (strength < config.minStrengthThreshold) {
      result.skipped++;
      continue;
    }

    // 获取账户
    const account = await prisma.account.findFirst();
    if (!account) {
      result.failed++;
      result.errors.push(`信号 ${signal.id}: 账户不存在`);
      continue;
    }

    // 风控检查
    try {
      const riskCheck = await checkRisk({
        accountId: account.id,
        symbol: signal.symbol,
        direction: signal.direction as 'buy' | 'sell',
        price: Number(signal.price),
        quantity: 100, // 默认数量
      });

      if (!riskCheck.passed) {
        result.skipped++;
        continue;
      }

      // 执行下单（模拟）
      // TODO: 实际调用 LongPort API
      const client = getLongBridgeClient();
      
      // 模拟下单成功
      await prisma.signal.update({
        where: { id: signal.id },
        data: {
          status: 'executed',
          executedAt: new Date(),
        },
      });

      result.executed++;
      console.log(`✅ 自动执行信号: ${signal.symbol} ${signal.direction} @ ${signal.price}`);
    } catch (error: any) {
      result.failed++;
      result.errors.push(`信号 ${signal.id}: ${error.message}`);
    }
  }

  return result;
}

/**
 * 获取自动化状态
 */
export async function getAutoStatus(): Promise<{
  enabled: boolean;
  todayExecuted: number;
  pendingCount: number;
  lastRun: string | null;
}> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [todayCount, pendingCount, lastExecution] = await Promise.all([
    prisma.signal.count({
      where: {
        status: 'executed',
        executedAt: { gte: today },
      },
    }),
    prisma.signal.count({
      where: { status: 'pending' },
    }),
    prisma.signal.findFirst({
      where: { status: 'executed' },
      orderBy: { executedAt: 'desc' },
    }),
  ]);

  return {
    enabled: DEFAULT_CONFIG.enabled,
    todayExecuted: todayCount,
    pendingCount,
    lastRun: lastExecution?.executedAt?.toISOString() || null,
  };
}
