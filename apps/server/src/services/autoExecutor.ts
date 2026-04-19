/**
 * @file autoExecutor.ts
 * @description 自动化执行服务 - 模拟交易版
 */

import { PrismaClient } from '@prisma/client';
import { checkRisk } from './riskChecker.js';
import { processSignal, updatePositionsPrice } from './simulatedExecutor.js';
import { executeRealTrade } from './longbridge-py.js';
import { getTradingMode } from './tradingMode.js';
import { canTrade } from './marketHours.js';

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
  maxAutoExecutePerDay: 20,
  minStrengthThreshold: 0.7,
  confirmRequired: false,
  strategies: {
    grid: true,
    momentum: true,
    rsi: true,
  },
};

/**
 * 处理待执行信号 - 使用模拟交易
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

  // 🌍 检查市场交易时间（仅美股/港股）
  const sampleSymbol = 'AAPL'; // 从任意信号中取一个symbol来判断市场
  const pendingForCheck = await prisma.signal.findFirst({
    where: { status: 'pending', expiresAt: { gt: new Date() } },
    orderBy: { strength: 'desc' },
  });
  if (pendingForCheck) {
    const tradeCheck = await canTrade(pendingForCheck.symbol);
    if (!tradeCheck.canTrade) {
      result.errors.push(`[市场时间] ${tradeCheck.reason}`);
      return result;
    }
  }

  // 获取今日已自动执行次数
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayAutoExecutions = await prisma.signal.count({
    where: {
      status: 'executed',
      executedAt: { gte: today },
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

    // 风控检查 (使用模拟账户)
    const account = await prisma.account.findFirst({ where: { accountType: 'sim' } });
    if (!account) {
      result.failed++;
      result.errors.push(`信号 ${signal.id}: 模拟账户不存在`);
      continue;
    }

    try {
      const riskCheck = await checkRisk({
        accountId: account.id,
        symbol: signal.symbol,
        direction: signal.direction as 'buy' | 'sell',
        price: Number(signal.price),
        quantity: signal.metadata?.positionSize || 100,
      });

      if (!riskCheck.passed) {
        result.skipped++;
        continue;
      }

      // 根据交易模式执行
      const mode = await getTradingMode();
      let execResult: { success: boolean; error?: string };

      if (mode === 'live') {
        // 实盘交易
        execResult = await executeRealTrade({
          accountId: account.id,
          symbol: signal.symbol,
          direction: signal.direction as 'buy' | 'sell',
          quantity: signal.metadata?.positionSize || 10,
          price: Number(signal.price),
        });
      } else {
        // 模拟交易
        execResult = await processSignal(signal.id);
      }
      if (execResult.success) {
        result.executed++;
      } else {
        result.failed++;
        result.errors.push(`信号 ${signal.id}: ${execResult.error}`);
      }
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

// 定时更新持仓价格
export async function scheduledPriceUpdate() {
  console.log('📊 [定时任务] 更新持仓价格...');
  try {
    await updatePositionsPrice();
    console.log('✅ 持仓价格更新完成');
  } catch (e: any) {
    console.error('持仓价格更新失败:', e.message);
  }
}
