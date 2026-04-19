/**
 * @file trading.ts
 * @description 账户、持仓、行情 API 路由
 */
import { Router, Request, Response } from 'express';
import { initLongBridge, getAccount, getPositions } from '../services/longbridge-py.js';
import { getQuote as getMarketQuote } from '../services/marketDataProvider.js';

const router = Router();

// 初始化 LongBridge（用于账户/持仓）
initLongBridge().catch(console.error);

/**
 * GET /api/v1/account
 * 获取账户信息
 */
router.get('/account', async (req: Request, res: Response) => {
  try {
    const account = await getAccount();
    res.json({
      code: 0,
      data: account,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/positions
 * 获取持仓列表
 */
router.get('/positions', async (req: Request, res: Response) => {
  try {
    const positions = await getPositions();
    res.json({
      code: 0,
      data: positions,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/quote/:symbol
 * 获取行情
 */
router.get('/quote/:symbol', async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    const quote = await getMarketQuote(symbol);
    if (!quote) {
      return res.status(404).json({
        code: 1,
        message: '股票不存在',
      });
    }
    res.json({
      code: 0,
      data: quote,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

export default router;
