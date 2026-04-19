/**
 * 收益曲线 API
 */
import { Router, Request, Response } from 'express';
import { getAccount, getPositions } from '../services/longbridge-py.js';
import { prisma } from '../config/database.js';

const router = Router();

/**
 * 生成每日快照
 */
async function generateDailySnapshot(accountId: string) {
  const account = await getAccount();
  const positions = await getPositions();
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  // 获取昨日快照计算当日收益
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  const lastSnapshot = await prisma.portfolioSnapshot.findFirst({
    where: { accountId },
    orderBy: { date: 'desc' }
  });
  
  const lastTotalAsset = lastSnapshot?.totalAsset || account.balance + account.marketValue;
  const dayReturn = (account.balance + account.marketValue) - Number(lastTotalAsset);
  const dayReturnPct = Number(lastTotalAsset) > 0 ? (dayReturn / Number(lastTotalAsset)) * 100 : 0;
  
  const totalReturn = account.balance + account.marketValue - 100000; // 假设初始资金 100000
  const totalReturnPct = (totalReturn / 100000) * 100;
  
  await prisma.portfolioSnapshot.upsert({
    where: {
      accountId_date: {
        accountId,
        date: today
      }
    },
    create: {
      accountId,
      date: today,
      totalAsset: account.balance + account.marketValue,
      marketValue: account.marketValue,
      balance: account.balance,
      dayReturn,
      dayReturnPct,
      totalReturn,
      totalReturnPct,
      positions: positions as any
    },
    update: {
      totalAsset: account.balance + account.marketValue,
      marketValue: account.marketValue,
      balance: account.balance,
      dayReturn,
      dayReturnPct,
      totalReturn,
      totalReturnPct,
      positions: positions as any
    }
  });
  
  return { account, positions };
}

/**
 * GET /api/v1/equity-curve
 * 获取收益曲线数据
 */
router.get('/equity-curve', async (req: Request, res: Response) => {
  try {
    const { days = '30' } = req.query;
    const daysNum = parseInt(days as string) || 30;
    
    // 生成今日快照
    await generateDailySnapshot('default');
    
    // 获取历史快照
    const snapshots = await prisma.portfolioSnapshot.findMany({
      where: {
        accountId: 'default',
        date: {
          gte: new Date(Date.now() - daysNum * 24 * 60 * 60 * 1000)
        }
      },
      orderBy: { date: 'asc' }
    });
    
    res.json({
      code: 0,
      data: {
        snapshots: snapshots.map(s => ({
          date: s.date,
          totalAsset: Number(s.totalAsset),
          marketValue: Number(s.marketValue),
          balance: Number(s.balance),
          dayReturn: Number(s.dayReturn),
          dayReturnPct: Number(s.dayReturnPct),
          totalReturn: Number(s.totalReturn),
          totalReturnPct: Number(s.totalReturnPct)
        })),
        summary: {
          totalReturn: snapshots.length > 0 ? Number(snapshots[snapshots.length - 1].totalReturn) : 0,
          totalReturnPct: snapshots.length > 0 ? Number(snapshots[snapshots.length - 1].totalReturnPct) : 0,
          maxDrawdown: calculateMaxDrawdown(snapshots),
          sharpeRatio: calculateSharpeRatio(snapshots)
        }
      }
    });
  } catch (error: any) {
    console.error('获取收益曲线失败:', error);
    res.status(500).json({
      code: 1,
      message: error.message
    });
  }
});

/**
 * GET /api/v1/equity-curve/latest
 * 获取最新快照
 */
router.get('/equity-curve/latest', async (req: Request, res: Response) => {
  try {
    await generateDailySnapshot('default');
    
    const latest = await prisma.portfolioSnapshot.findFirst({
      where: { accountId: 'default' },
      orderBy: { date: 'desc' }
    });
    
    res.json({
      code: 0,
      data: latest ? {
        date: latest.date,
        totalAsset: Number(latest.totalAsset),
        marketValue: Number(latest.marketValue),
        balance: Number(latest.balance),
        dayReturn: Number(latest.dayReturn),
        dayReturnPct: Number(latest.dayReturnPct),
        totalReturn: Number(latest.totalReturn),
        totalReturnPct: Number(latest.totalReturnPct)
      } : null
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message
    });
  }
});

// 计算最大回撤
function calculateMaxDrawdown(snapshots: any[]): number {
  if (snapshots.length < 2) return 0;
  
  let maxDrawdown = 0;
  let peak = snapshots[0].totalAsset;
  
  for (const s of snapshots) {
    if (Number(s.totalAsset) > peak) {
      peak = Number(s.totalAsset);
    }
    const drawdown = (peak - Number(s.totalAsset)) / peak;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
  }
  
  return maxDrawdown * 100;
}

// 计算夏普比率（简化版）
function calculateSharpeRatio(snapshots: any[]): number {
  if (snapshots.length < 2) return 0;
  
  const returns = snapshots.map(s => Number(s.dayReturnPct));
  const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length;
  const stdDev = Math.sqrt(variance);
  
  return stdDev > 0 ? (avgReturn * 252) / (stdDev * Math.sqrt(252)) : 0;
}

// 导出给 scheduler 调用的包裹函数
export async function runDailySnapshot() {
  await generateDailySnapshot('default');
}

export default router;
