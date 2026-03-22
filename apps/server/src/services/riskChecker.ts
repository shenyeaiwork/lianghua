/**
 * @file riskChecker.ts
 * @description 风控检查服务
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// 风控规则
export const RISK_RULES = {
  maxSinglePosition: 0.2,      // 单只最大20%
  maxSectorPosition: 0.4,      // 单行业最大40%
  maxTotalPosition: 0.95,     // 总仓位最大95%
  singleStopLoss: -0.08,       // 个股止损-8%
  totalStopLoss: -0.1,         // 总仓位止损-10%
  maxDailyTrades: 10,          // 日交易次数上限
  minHoldingDays: 1,           // 最少持仓天数
  minCashRatio: 0.05,          // 最小现金比例5%
};

export interface RiskCheckParams {
  accountId: string;
  symbol: string;
  direction: 'buy' | 'sell';
  price: number;
  quantity: number;
}

export interface RiskCheckResult {
  passed: boolean;
  rejected: boolean;
  errors: string[];
  warnings: string[];
  details: {
    currentPosition: number;
    singlePosition: number;
    dailyTradeCount: number;
    estimatedCashAfter: number;
    estimatedPositionAfter: number;
  };
}

/**
 * 风控检查
 */
export async function checkRisk(params: RiskCheckParams): Promise<RiskCheckResult> {
  const { accountId, symbol, direction, price, quantity } = params;
  const result: RiskCheckResult = {
    passed: false,
    rejected: false,
    errors: [],
    warnings: [],
    details: {
      currentPosition: 0,
      singlePosition: 0,
      dailyTradeCount: 0,
      estimatedCashAfter: 0,
      estimatedPositionAfter: 0,
    },
  };

  try {
    // 获取账户信息
    const account = await prisma.account.findFirst({ where: { id: accountId } });
    if (!account) {
      result.errors.push('账户不存在');
      return result;
    }

    // 获取持仓
    const positions = await prisma.position.findMany({ where: { accountId } });
    const totalAsset = Number(account.totalAsset) || 1;
    const marketValue = Number(account.marketValue) || 0;
    const balance = Number(account.balance) || 0;
    
    // 计算当前仓位
    const currentPositionRatio = marketValue / totalAsset;
    result.details.currentPosition = currentPositionRatio;

    // 检查总仓位
    if (direction === 'buy') {
      const estimatedCost = price * quantity;
      const newMarketValue = marketValue + estimatedCost;
      const newPositionRatio = newMarketValue / (totalAsset + estimatedCost);
      
      if (newPositionRatio > RISK_RULES.maxTotalPosition) {
        result.errors.push(`总仓位超过限制 (${(newPositionRatio * 100).toFixed(1)}% > ${(RISK_RULES.maxTotalPosition * 100)}%)`);
      }
      
      if (balance < estimatedCost) {
        result.errors.push(`现金不足 (需要: ¥${estimatedCost.toFixed(2)}, 可用: ¥${balance.toFixed(2)})`);
      }
      
      result.details.estimatedCashAfter = balance - estimatedCost;
      result.details.estimatedPositionAfter = newPositionRatio;
    } else {
      // 卖出
      result.details.estimatedCashAfter = balance + price * quantity;
      const soldValue = price * quantity;
      result.details.estimatedPositionAfter = (marketValue - soldValue) / totalAsset;
    }

    // 检查单只仓位
    const position = positions.find(p => p.symbol === symbol);
    if (position) {
      const positionValue = Number(position.marketValue);
      const positionRatio = positionValue / totalAsset;
      result.details.singlePosition = positionRatio;

      if (direction === 'buy') {
        const newPositionValue = positionValue + price * quantity;
        const newPositionRatio = newPositionValue / totalAsset;
        
        if (newPositionRatio > RISK_RULES.maxSinglePosition) {
          result.errors.push(`单只仓位超过限制 (${(newPositionRatio * 100).toFixed(1)}% > ${(RISK_RULES.maxSinglePosition * 100)}%)`);
        }
      }

      // 检查止损
      const floatPnl = Number(position.floatPnl);
      const avgCost = Number(position.avgCost);
      if (floatPnl / (avgCost * position.quantity) < RISK_RULES.singleStopLoss) {
        result.warnings.push(`持仓触发止损线 (${((floatPnl / (avgCost * position.quantity)) * 100).toFixed(1)}% < ${(RISK_RULES.singleStopLoss * 100)}%)`);
      }
    }

    // 检查日交易次数
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dailyTrades = await prisma.order.count({
      where: {
        accountId,
        createdAt: { gte: today },
        status: { in: ['filled', 'partial'] },
      },
    });
    result.details.dailyTradeCount = dailyTrades;

    if (dailyTrades >= RISK_RULES.maxDailyTrades) {
      result.errors.push(`日交易次数超限 (${dailyTrades} >= ${RISK_RULES.maxDailyTrades})`);
    }

    // 判断是否通过
    result.passed = result.errors.length === 0;
    result.rejected = result.errors.length > 0;

  } catch (error: any) {
    result.errors.push(`风控检查异常: ${error.message}`);
  }

  return result;
}

/**
 * 获取风控状态
 */
export async function getRiskStatus(accountId: string): Promise<{
  totalPosition: number;
  dailyTrades: number;
  rules: typeof RISK_RULES;
}> {
  const account = await prisma.account.findFirst({ where: { id: accountId } });
  const totalAsset = Number(account?.totalAsset) || 1;
  const marketValue = Number(account?.marketValue) || 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dailyTrades = await prisma.order.count({
    where: {
      accountId,
      createdAt: { gte: today },
      status: { in: ['filled', 'partial'] },
    },
  });

  return {
    totalPosition: marketValue / totalAsset,
    dailyTrades,
    rules: RISK_RULES,
  };
}
