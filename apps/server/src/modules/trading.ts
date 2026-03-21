/**
 * @file trading.ts
 * @author Claude Code
 * @date 2026-03-21
 * @description 账户、持仓、行情、下单、撤单等交易 API 路由
 */
import { Router, Request, Response } from 'express';
import { getLongBridgeClient, initLongBridge } from '../services/longbridge.js';

const router = Router();

// 初始化 LongBridge
initLongBridge().catch(console.error);

/**
 * GET /api/v1/account
 * 获取账户信息
 */
router.get('/account', async (req: Request, res: Response) => {
  try {
    const client = getLongBridgeClient();
    const account = await client.getAccount();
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
    const client = getLongBridgeClient();
    const positions = await client.getPositions();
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
    const client = getLongBridgeClient();
    const quote = await client.getQuote(symbol);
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

/**
 * POST /api/v1/order
 * 下单
 */
router.post('/order', async (req: Request, res: Response) => {
  try {
    const { symbol, direction, type, price, quantity } = req.body;
    
    if (!symbol || !direction || !type || !quantity) {
      return res.status(400).json({
        code: 1,
        message: '参数不完整',
      });
    }

    const client = getLongBridgeClient();
    const result = await client.submitOrder({
      symbol,
      direction,
      type,
      price,
      quantity,
    });

    res.json({
      code: 0,
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * DELETE /api/v1/order/:orderId
 * 撤单
 */
router.delete('/order/:orderId', async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params;
    const client = getLongBridgeClient();
    const result = await client.cancelOrder(orderId);
    
    res.json({
      code: result ? 0 : 1,
      data: { success: result },
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/orders
 * 获取订单列表
 */
router.get('/orders', async (req: Request, res: Response) => {
  try {
    const client = getLongBridgeClient();
    const orders = await client.getOrders();
    res.json({
      code: 0,
      data: orders,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

export default router;
