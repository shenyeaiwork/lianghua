/**
 * @file simTrading.ts
 * @description 模拟交易 API - 直连数据库
 */
import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { processSignal, updatePositionsPrice } from '../services/simulatedExecutor.js';

const prisma = new PrismaClient();
const router = Router();

/**
 * GET /api/v1/sim/account
 * 获取模拟账户
 */
router.get('/account', async (req: Request, res: Response) => {
  try {
    const account = await prisma.account.findFirst({
      where: { accountType: 'sim' },
    });
    
    if (!account) {
      return res.json({
        code: 0,
        data: {
          balance: 100000,
          available: 100000,
          marketValue: 0,
          totalAsset: 100000,
          currency: 'USD',
        },
      });
    }

    // 计算今日盈亏
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const todayFlows = await prisma.accountFlow.findMany({
      where: {
        accountId: account.id,
        occurredAt: { gte: today },
      },
    });

    const dayPnL = todayFlows.reduce((sum, f) => sum + Number(f.amount), 0);

    res.json({
      code: 0,
      data: {
        id: account.id,
        balance: account.balance,
        available: account.available,
        marketValue: account.marketValue,
        totalAsset: account.totalAsset,
        currency: account.currency,
        dayPnl: dayPnL,
        dayPnlPct: Number(account.totalAsset) > 0 ? dayPnL / (Number(account.totalAsset) - dayPnL) : 0,
      },
    });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * GET /api/v1/sim/positions
 * 获取模拟持仓
 */
router.get('/positions', async (req: Request, res: Response) => {
  try {
    const account = await prisma.account.findFirst({
      where: { accountType: 'sim' },
    });

    if (!account) {
      return res.json({ code: 0, data: [] });
    }

    const positions = await prisma.position.findMany({
      where: { accountId: account.id },
    });

    // 更新实时价格
    await updatePositionsPrice();
    
    // 重新获取最新价格
    const updatedPositions = await prisma.position.findMany({
      where: { accountId: account.id },
    });

    // 计算总市值和总盈亏
    let totalMarketValue = 0;
    let totalFloatPnl = 0;

    const positionsWithStats = updatedPositions.map((p: any) => {
      totalMarketValue += Number(p.marketValue);
      totalFloatPnl += Number(p.floatPnl);
      return {
        id: p.id,
        symbol: p.symbol,
        name: p.name,
        quantity: p.quantity,
        avgCost: Number(p.avgCost).toFixed(2),
        currentPrice: Number(p.currentPrice).toFixed(2),
        marketValue: Number(p.marketValue).toFixed(2),
        floatPnl: Number(p.floatPnl).toFixed(2),
        floatPnlPct: Number(p.avgCost) > 0 
          ? ((Number(p.currentPrice) - Number(p.avgCost)) / Number(p.avgCost) * 100).toFixed(2)
          : '0.00',
      };
    });

    res.json({
      code: 0,
      data: {
        positions: positionsWithStats,
        summary: {
          totalMarketValue: totalMarketValue.toFixed(2),
          totalFloatPnl: totalFloatPnl.toFixed(2),
          positionCount: positionsWithStats.length,
        },
      },
    });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * GET /api/v1/sim/trades
 * 获取交易历史
 */
router.get('/trades', async (req: Request, res: Response) => {
  try {
    const account = await prisma.account.findFirst({
      where: { accountType: 'sim' },
    });

    if (!account) {
      return res.json({ code: 0, data: [] });
    }

    const trades = await prisma.order.findMany({
      where: { 
        accountId: account.id,
        status: 'filled',
      },
      orderBy: { filledAt: 'desc' },
      take: 50,
    });

    res.json({
      code: 0,
      data: trades.map((t: any) => ({
        id: t.id,
        symbol: t.symbol,
        direction: t.direction,
        quantity: t.quantity,
        price: Number(t.avgPrice).toFixed(2),
        total: (Number(t.avgPrice) * t.quantity).toFixed(2),
        commission: (Number(t.avgPrice) * t.quantity * 0.001).toFixed(2),
        filledAt: t.filledAt,
        signalId: t.signalId,
      })),
    });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * POST /api/v1/sim/execute/:signalId
 * 执行指定信号
 */
router.post('/execute/:signalId', async (req: Request, res: Response) => {
  try {
    const { signalId } = req.params;
    const result = await processSignal(signalId);
    
    if (result.success) {
      res.json({ code: 0, message: '信号已执行', data: result });
    } else {
      res.status(400).json({ code: 1, message: result.error });
    }
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * POST /api/v1/sim/update-prices
 * 手动更新持仓价格
 */
router.post('/update-prices', async (req: Request, res: Response) => {
  try {
    await updatePositionsPrice();
    res.json({ code: 0, message: '价格已更新' });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

export default router;
