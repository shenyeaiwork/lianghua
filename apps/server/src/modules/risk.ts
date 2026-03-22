/**
 * @file risk.ts
 * @description 风控 API 路由
 */
import { Router, Request, Response } from 'express';
import { checkRisk, getRiskStatus } from '../services/riskChecker.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const router = Router();

/**
 * POST /api/v1/risk/check
 * 风控检查
 */
router.post('/check', async (req: Request, res: Response) => {
  try {
    const { accountId, symbol, direction, price, quantity } = req.body;

    if (!accountId || !symbol || !direction || !price || !quantity) {
      return res.status(400).json({
        code: 1,
        message: '参数不完整',
      });
    }

    const result = await checkRisk({
      accountId,
      symbol,
      direction,
      price,
      quantity,
    });

    res.json({
      code: result.passed ? 0 : 1,
      passed: result.passed,
      rejected: result.rejected,
      errors: result.errors,
      warnings: result.warnings,
      details: result.details,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/risk/status
 * 风控状态
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    // 获取第一个账户作为默认
    const account = await prisma.account.findFirst();
    if (!account) {
      return res.json({
        code: 0,
        data: {
          totalPosition: 0,
          dailyTrades: 0,
          rules: {
            maxSinglePosition: 0.2,
            maxTotalPosition: 0.95,
            maxDailyTrades: 10,
            singleStopLoss: -0.08,
          },
        },
      });
    }

    const status = await getRiskStatus(account.id);

    res.json({
      code: 0,
      data: status,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/risk/rules
 * 获取风控规则
 */
router.get('/rules', async (req: Request, res: Response) => {
  const { checkRisk, RISK_RULES } = await import('../services/riskChecker.js');
  
  res.json({
    code: 0,
    data: RISK_RULES,
  });
});

export default router;
