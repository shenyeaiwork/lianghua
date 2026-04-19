/**
 * @file strategyResearch.ts
 * @description 策略研究 API
 */
import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { strategyAgent } from '../agents/strategy-agent.js';

const router = Router();

// 简单的内存存储（用于测试）
const researchHistory: any[] = [];

/**
 * POST /api/v1/strategy-research
 * 触发策略研究
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    console.log('[StrategyResearch] 收到策略研究请求');

    // 测试市场数据
    const marketData = [
      { symbol: 'AAPL', price: 251.49, changePercent: -0.41 },
      { symbol: 'NVDA', price: 875.0, changePercent: 2.5 },
      { symbol: 'AMZN', price: 210.14, changePercent: -0.97 },
      { symbol: 'GOOGL', price: 302.06, changePercent: -0.89 },
    ];

    const positions = [
      { symbol: 'AAPL', quantity: 99, avgCost: 252.52, currentPrice: 251.49 },
    ];

    // 调用 Strategy Agent 研究策略
    const result = await strategyAgent.researchStrategy({
      marketData,
      positions,
    });

    if (result.success) {
      const { strategy } = result;
      
      // 保存到历史记录
      const researchRecord = {
        id: uuidv4(),
        strategy: strategy,
        researchedAt: result.researchedAt,
      };
      researchHistory.push(researchRecord);

      console.log(`[StrategyResearch] 策略研究完成: ${strategy.name}`);

      res.json({
        code: 0,
        data: {
          strategy: strategy,
          researchId: researchRecord.id,
        },
      });
    } else {
      res.status(500).json({
        code: 1,
        message: result.error || '策略研究失败',
      });
    }

  } catch (error: any) {
    console.error('[StrategyResearch] 研究失败:', error);
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/strategy-research/status
 * 获取研究状态
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const agentStatus = strategyAgent.getStatus();
    
    res.json({
      code: 0,
      data: {
        agent: agentStatus,
        recentResearch: researchHistory.slice(-5),
        totalResearchCount: researchHistory.length,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/strategy-research/results
 * 获取已研究的策略列表
 */
router.get('/results', async (req: Request, res: Response) => {
  try {
    res.json({
      code: 0,
      data: researchHistory.map(r => ({
        id: r.id,
        name: r.strategy?.name || '未命名',
        type: r.strategy?.type || 'unknown',
        description: r.strategy?.description || '',
        researchedAt: r.researchedAt,
      })),
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

export default router;
