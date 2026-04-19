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

/**
 * POST /api/v1/sim/trade
 * 直接下单交易（测试用）
 */
router.post('/trade', async (req: Request, res: Response) => {
  try {
    const { symbol, direction, quantity, price } = req.body;
    
    if (!symbol || !direction || !quantity || !price) {
      return res.status(400).json({ 
        code: 1, 
        message: '缺少参数: symbol, direction, quantity, price' 
      });
    }
    
    // 获取模拟账户
    const account = await prisma.account.findFirst({
      where: { accountType: 'sim' },
    });
    
    if (!account) {
      return res.status(400).json({ code: 1, message: '模拟账户不存在' });
    }
    
    const totalCost = quantity * price;
    
    // 买入需要扣钱，卖出加钱
    if (direction === 'buy') {
      if (Number(account.available) < totalCost) {
        return res.status(400).json({ 
          code: 1, 
          message: `余额不足: 需要 ${totalCost.toFixed(2)}, 可用 ${account.available}` 
        });
      }
      
      // 更新账户
      await prisma.account.update({
        where: { id: account.id },
        data: {
          available: { decrement: totalCost },
        }
      });
      
      // 添加/更新持仓
      const existingPos = await prisma.position.findFirst({
        where: { accountId: account.id, symbol }
      });
      
      if (existingPos) {
        const newQty = existingPos.quantity + quantity;
        const newAvgCost = (Number(existingPos.avgCost) * existingPos.quantity + totalCost) / newQty;
        await prisma.position.update({
          where: { id: existingPos.id },
          data: {
            quantity: newQty,
            avgCost: newAvgCost,
          }
        });
      } else {
        await prisma.position.create({
          data: {
            accountId: account.id,
            symbol,
            quantity,
            avgCost: price,
            currentPrice: price,
            marketValue: totalCost,
            floatPnl: 0,
            realizedPnl: 0,
            positionPnl: 0,
            ratio: totalCost / Number(account.totalAsset),
          }
        });
      }
      
    } else {
      // 卖出
      const position = await prisma.position.findFirst({
        where: { accountId: account.id, symbol }
      });
      
      if (!position || position.quantity < quantity) {
        return res.status(400).json({ 
          code: 1, 
          message: `持仓不足: 需要 ${quantity}, 持有 ${position?.quantity || 0}` 
        });
      }
      
      // 更新账户
      await prisma.account.update({
        where: { id: account.id },
        data: {
          available: { increment: totalCost },
        }
      });
      
      // 更新持仓
      const newQty = position.quantity - quantity;
      if (newQty === 0) {
        await prisma.position.delete({ where: { id: position.id } });
      } else {
        await prisma.position.update({
          where: { id: position.id },
          data: { quantity: newQty }
        });
      }
    }
    
    // 记录资金流水
    await prisma.accountFlow.create({
      data: {
        accountId: account.id,
        type: direction === 'buy' ? 'buy' : 'sell',
        amount: direction === 'buy' ? -totalCost : totalCost,
        balance: Number(account.available) + (direction === 'buy' ? -totalCost : totalCost),
        occurredAt: new Date(),
        remark: `${direction === 'buy' ? '买入' : '卖出'} ${symbol} ${quantity}股 @ $${price}`,
      }
    });
    
    res.json({ 
      code: 0, 
      message: `${direction === 'buy' ? '买入' : '卖出'}成功`,
      data: { symbol, direction, quantity, price, totalAmount: totalCost }
    });
    
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

export default router;
