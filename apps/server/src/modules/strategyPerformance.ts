/**
 * @file strategyPerformance.ts
 * @description 策略表现统计 API
 */
import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { getSignals } from '../services/signalGenerator.js';

const prisma = new PrismaClient();
const router = Router();

/**
 * GET /api/v1/strategies/performance
 * 获取策略表现统计
 */
router.get('/performance', async (req: Request, res: Response) => {
  try {
    const signals = await getSignals({ limit: 500 });
    
    // 获取策略映射
    const strategies = await prisma.strategy.findMany();
    const strategyMap: Record<string, { type: string; name: string }> = {};
    strategies.forEach(s => { strategyMap[s.id] = { type: s.type, name: s.name }; });

    // 按策略分组统计
    const strategyStats: Record<string, any> = {
      grid: { strategyId: 'grid', strategyName: '网格交易', signalCount: 0, executedCount: 0, winCount: 0, totalPnl: 0, avgPnl: 0 },
      momentum: { strategyId: 'momentum', strategyName: '动量突破', signalCount: 0, executedCount: 0, winCount: 0, totalPnl: 0, avgPnl: 0 },
      rsi: { strategyId: 'rsi', strategyName: 'RSI超买超卖', signalCount: 0, executedCount: 0, winCount: 0, totalPnl: 0, avgPnl: 0 },
    };

    signals.forEach(s => {
      const stratType = strategyMap[s.strategyId]?.type;
      if (stratType && strategyStats[stratType]) {
        strategyStats[stratType].signalCount++;
        if (s.status === 'executed') {
          strategyStats[stratType].executedCount++;
          const pnl = s.metadata?.pnl || 0;
          strategyStats[stratType].totalPnl += pnl;
          if (pnl > 0) strategyStats[stratType].winCount++;
        }
      }
    });

    // 计算胜率和平均收益
    const byStrategy = Object.values(strategyStats).map((s: any) => ({
      ...s,
      winRate: s.executedCount > 0 ? s.winCount / s.executedCount : 0,
      avgReturn: s.executedCount > 0 ? s.totalPnl / s.executedCount : 0,
      totalReturn: s.totalPnl,
    }));

    const totalExecuted = byStrategy.reduce((sum, s) => sum + s.executedCount, 0);
    const totalWin = byStrategy.reduce((sum, s) => sum + s.winCount, 0);
    const totalPnl = byStrategy.reduce((sum, s) => sum + s.totalPnl, 0);

    res.json({
      code: 0,
      data: {
        summary: {
          totalSignals: signals.length,
          executedSignals: totalExecuted,
          pendingSignals: signals.filter(s => s.status === 'pending').length,
          winRate: totalExecuted > 0 ? totalWin / totalExecuted : 0,
          avgReturn: totalExecuted > 0 ? totalPnl / totalExecuted : 0,
          totalReturn: totalPnl,
        },
        byStrategy,
      },
    });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * GET /api/v1/strategies
 * 获取策略列表
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const strategies = await prisma.strategy.findMany();
    res.json({
      code: 0,
      data: strategies,
    });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

export default router;
