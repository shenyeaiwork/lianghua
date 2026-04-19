/**
 * @file realtimeTrading.ts
 * @description 实时交易 API
 */
import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { realtimeMarket } from '../services/realtimeMarket.js';
import { conditionEngine, Condition, ConditionEngine } from '../services/conditionEngine.js';
import { realtimeExecutor } from '../services/realtimeExecutor.js';

const router = Router();

/**
 * GET /api/v1/realtime/status
 * 获取实时交易状态
 */
router.get('/status', (req: Request, res: Response) => {
  try {
    const status = {
      realtimeExecutor: realtimeExecutor.getStatus(),
      subscriptions: realtimeMarket.getSubscriptions(),
    };
    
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
 * POST /api/v1/realtime/analyze
 * 手动触发AI分析指定股票
 */
router.post('/analyze', async (req: Request, res: Response) => {
  try {
    const { symbol } = req.body;
    
    if (!symbol) {
      return res.status(400).json({
        code: 1,
        message: '缺少参数: symbol',
      });
    }

    // 获取历史数据
    const history = realtimeMarket.getHistory(symbol, 50);
    
    if (history.length < 5) {
      return res.status(400).json({
        code: 1,
        message: `数据不足，当前只有${history.length}个数据点，需要至少5个`,
      });
    }

    // 获取当前行情
    const quote = await realtimeMarket.getQuote(symbol);
    
    if (!quote) {
      return res.status(400).json({
        code: 1,
        message: '获取行情失败',
      });
    }

    // 计算技术指标
    const { calculateAllIndicators } = await import('../services/technicalIndicators.js');
    const indicators = calculateAllIndicators(history);

    // 获取持仓
    const positions = await prisma.position.findMany({
      where: { account: { accountType: 'sim' } },
    });

    // 调用AI决策
    const { makeTradingDecision } = await import('../services/aiTradingDecision.js');
    const decision = await makeTradingDecision({
      symbol,
      priceData: history,
      indicators,
      currentPrice: quote.lastDone,
      positions: positions.map((p) => ({
        symbol: p.symbol,
        quantity: p.quantity,
        avgCost: Number(p.avgCost),
        currentPrice: Number(p.currentPrice),
      })),
    });

    res.json({
      code: 0,
      data: {
        symbol,
        quote,
        indicators,
        decision,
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
 * GET /api/v1/realtime/indicators/:symbol
 * 获取股票技术指标
 */
router.get('/indicators/:symbol', async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    
    const history = realtimeMarket.getHistory(symbol, 50);
    
    if (history.length < 5) {
      return res.status(400).json({
        code: 1,
        message: `数据不足，当前只有${history.length}个数据点`,
      });
    }

    const { calculateAllIndicators } = await import('../services/technicalIndicators.js');
    const indicators = calculateAllIndicators(history);

    res.json({
      code: 0,
      data: {
        symbol,
        historyLength: history.length,
        indicators,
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
 * GET /api/v1/realtime/decision/:symbol
 * 获取最近一次AI决策
 */
router.get('/decision/:symbol', (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    const decision = realtimeExecutor.getRecentDecision(symbol);

    if (!decision) {
      return res.json({
        code: 0,
        data: null,
        message: '暂无缓存的决策',
      });
    }

    res.json({
      code: 0,
      data: decision,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/realtime/start
 * 启动实时交易引擎
 */
router.post('/start', (req: Request, res: Response) => {
  try {
    realtimeExecutor.start();
    
    res.json({
      code: 0,
      message: '实时交易引擎已启动',
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/realtime/stop
 * 停止实时交易引擎
 */
router.post('/stop', (req: Request, res: Response) => {
  try {
    realtimeExecutor.stop();
    
    res.json({
      code: 0,
      message: '实时交易引擎已停止',
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/realtime/subscribe
 * 订阅股票实时行情
 */
router.post('/subscribe', (req: Request, res: Response) => {
  try {
    const { symbols } = req.body;
    
    if (!symbols || !Array.isArray(symbols)) {
      return res.status(400).json({
        code: 1,
        message: 'symbols 参数必须是数组',
      });
    }

    realtimeMarket.subscribe(symbols);
    
    res.json({
      code: 0,
      data: {
        subscribed: symbols,
        allSubscriptions: realtimeMarket.getSubscriptions(),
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
 * POST /api/v1/realtime/conditions
 * 添加触发条件
 */
router.post('/conditions', (req: Request, res: Response) => {
  try {
    const { symbol, type, threshold, operator, name } = req.body;
    
    if (!symbol || !type || threshold === undefined) {
      return res.status(400).json({
        code: 1,
        message: '缺少必要参数: symbol, type, threshold',
      });
    }

    // 创建条件
    const condition: Condition = {
      id: uuidv4(),
      name: name || `${symbol} ${type} ${threshold}`,
      symbol,
      type,
      threshold,
      operator: operator || '>',
      enabled: true,
    };

    conditionEngine.addCondition(condition);
    
    res.json({
      code: 0,
      data: condition,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/realtime/conditions
 * 获取所有触发条件
 */
router.get('/conditions', (req: Request, res: Response) => {
  try {
    const conditions = conditionEngine.getConditions();
    
    res.json({
      code: 0,
      data: conditions,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * DELETE /api/v1/realtime/conditions/:id
 * 删除触发条件
 */
router.delete('/conditions/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    conditionEngine.removeCondition(id);
    
    res.json({
      code: 0,
      message: '条件已删除',
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/realtime/price-alert
 * 创建价格预警
 */
router.post('/price-alert', (req: Request, res: Response) => {
  try {
    const { symbol, price, direction, name } = req.body;
    
    if (!symbol || !price) {
      return res.status(400).json({
        code: 1,
        message: '缺少必要参数: symbol, price',
      });
    }

    // 直接创建条件对象
    const condition: Condition = {
      id: uuidv4(),
      name: name || `${symbol} 价格${direction === 'above' ? '高于' : '低于'} $${price}`,
      symbol,
      type: direction === 'above' ? 'price_above' : 'price_below',
      threshold: price,
      operator: direction === 'above' ? '>' : '<',
      enabled: true,
    };
    
    conditionEngine.addCondition(condition);
    
    res.json({
      code: 0,
      data: condition,
      message: `已创建价格预警: ${symbol} ${direction === 'above' ? '高于' : '低于'} $${price}`,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/realtime/quote/:symbol
 * 获取实时行情
 */
router.get('/quote/:symbol', async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    
    const quote = await realtimeMarket.getQuote(symbol);
    
    if (!quote) {
      return res.status(404).json({
        code: 1,
        message: '获取行情失败',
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
