/**
 * @file signals.ts
 * @description 信号 API 路由
 */
import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { generateSignals, getSignals, cancelSignal, SignalType } from '../services/signalGenerator.js';
import { processSignal } from '../services/simulatedExecutor.js';

const prisma = new PrismaClient();

const router = Router();

/**
 * GET /api/v1/signals
 * 获取信号列表
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { status, strategy, symbol, limit } = req.query;
    
    const signals = await getSignals({
      status: status as string,
      symbol: symbol as string,
      limit: limit ? parseInt(limit as string) : 50,
    });

    // 如果指定了策略类型过滤 - strategyId 是 UUID，需要单独查询
    let filtered = signals;
    if (strategy) {
      // 获取该策略类型的 ID
      const strat = await prisma.strategy.findFirst({ where: { type: strategy as string } });
      if (strat) {
        filtered = signals.filter(s => s.strategyId === strat.id);
      }
    }

    res.json({
      code: 0,
      data: filtered,
      total: filtered.length,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/signals/:id
 * 获取信号详情
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const signals = await getSignals({});
    const signal = signals.find(s => s.id === id);
    
    if (!signal) {
      return res.status(404).json({
        code: 1,
        message: '信号不存在',
      });
    }

    res.json({
      code: 0,
      data: signal,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/signals/generate
 * 触发信号生成
 */
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { symbols, strategies } = req.body;
    
    const signals = await generateSignals({
      symbols: symbols || ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN'],
      strategies: strategies || ['grid', 'momentum', 'rsi'],
    });

    res.json({
      code: 0,
      data: signals,
      message: `生成 ${signals.length} 个信号`,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/signals/:id/execute
 * 执行信号
 */
router.post('/:id/execute', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await processSignal(id);

    if (!result.success) {
      return res.status(400).json({
        code: 1,
        message: result.error || '执行失败',
      });
    }

    const signal = await prisma.signal.findUnique({ where: { id } });
    res.json({
      code: 0,
      data: signal,
      message: '信号已执行',
    });
  } catch (error: any) {
    res.status(400).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * DELETE /api/v1/signals/:id
 * 取消信号
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const signal = await cancelSignal(id);

    res.json({
      code: 0,
      data: signal,
      message: '信号已取消',
    });
  } catch (error: any) {
    res.status(400).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/signals/stats
 * 信号统计
 */
router.get('/stats/summary', async (req: Request, res: Response) => {
  try {
    const signals = await getSignals({ limit: 1000 });
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const todaySignals = signals.filter(s => s.createdAt >= today);
    
    // 获取策略映射
    const strategies = await prisma.strategy.findMany();
    const strategyMap: Record<string, string> = {};
    strategies.forEach(s => { strategyMap[s.id] = s.type; });

    const stats = {
      total: signals.length,
      pending: signals.filter(s => s.status === 'pending').length,
      executed: signals.filter(s => s.status === 'executed').length,
      cancelled: signals.filter(s => s.status === 'cancelled').length,
      todayBuy: todaySignals.filter(s => s.direction === 'buy').length,
      todaySell: todaySignals.filter(s => s.direction === 'sell').length,
      byStrategy: {
        grid: signals.filter(s => strategyMap[s.strategyId] === 'grid').length,
        momentum: signals.filter(s => strategyMap[s.strategyId] === 'momentum').length,
        rsi: signals.filter(s => strategyMap[s.strategyId] === 'rsi').length,
      },
    };

    res.json({
      code: 0,
      data: stats,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

export default router;
