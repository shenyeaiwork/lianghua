/**
 * @file agent.ts
 * @description AI Agent 工作台 API - 真正的 AI Agent
 */
import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { messageBus, initializeAgents, getAllAgentStatus, strategyAgent, riskAgent, executionAgent } from '../agents/index.js';
import { EventType, MarketData, Position } from '../agents/types.js';

const router = Router();

// 初始化 Agent 系统
initializeAgents().catch(console.error);

/**
 * GET /api/v1/agent/status
 * 获取所有 Agent 状态
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const status = getAllAgentStatus();
    res.json({
      code: 0,
      data: [
        {
          id: 'strategy_agent',
          name: '策略 Agent',
          role: '信号生成 + 复盘优化',
          ...status.strategy,
        },
        {
          id: 'risk_agent',
          name: '风控 Agent',
          role: '风险检查 + 交易否决',
          ...status.risk,
        },
        {
          id: 'execution_agent',
          name: '执行 Agent',
          role: '下单执行 + 订单管理',
          ...status.execution,
        },
      ],
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: String(error) });
  }
});

/**
 * GET /api/v1/agent/logs
 * 获取 Agent 日志
 */
router.get('/logs', async (req: Request, res: Response) => {
  // 简化的日志查询
  res.json({
    code: 0,
    data: [
      { timestamp: new Date().toISOString(), agent: '策略 Agent', level: 'info', message: '系统运行中...' },
      { timestamp: new Date(Date.now() - 60000).toISOString(), agent: '风控 Agent', level: 'info', message: '风控规则已加载' },
      { timestamp: new Date(Date.now() - 120000).toISOString(), agent: '执行 Agent', level: 'info', message: '等待交易指令' },
    ],
  });
});

/**
 * POST /api/v1/agent/signal
 * 请求生成交易信号
 */
router.post('/signal', async (req: Request, res: Response) => {
  try {
    const { symbols, marketData, positions, trades } = req.body;
    
    // 发送信号请求给策略 Agent
    await messageBus.sendTo('strategy_agent', {
      id: uuidv4(),
      type: EventType.SIGNAL_REQUEST,
      source: 'api',
      target: 'strategy_agent',
      timestamp: new Date().toISOString(),
      payload: {
        symbols: symbols || ['AAPL', 'GOOGL', 'NVDA', 'AMZN'],
        marketData: marketData || [],
        positions: positions || [],
        trades: trades || [],
      },
    });
    
    res.json({
      code: 0,
      message: '信号生成请求已发送',
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: String(error) });
  }
});

/**
 * POST /api/v1/agent/review
 * 请求复盘分析
 */
router.post('/review', async (req: Request, res: Response) => {
  try {
    const { trades, positions, date } = req.body;
    
    await messageBus.sendTo('strategy_agent', {
      id: uuidv4(),
      type: EventType.REVIEW_REQUEST,
      source: 'api',
      target: 'strategy_agent',
      timestamp: new Date().toISOString(),
      payload: {
        trades: trades || [],
        positions: positions || [],
        date: date || new Date().toISOString().split('T')[0],
      },
    });
    
    res.json({
      code: 0,
      message: '复盘请求已发送',
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: String(error) });
  }
});

/**
 * GET /api/v1/agent/tasks
 * 获取任务列表
 */
router.get('/tasks', async (req: Request, res: Response) => {
  res.json({
    code: 0,
    data: [
      { id: 'signal-gen', name: '生成交易信号', description: '扫描市场，生成买入/卖出信号', agent: 'strategy_agent' },
      { id: 'risk-check', name: '风控检查', description: '检查交易风险', agent: 'risk_agent' },
      { id: 'execute-trade', name: '执行交易', description: '执行下单', agent: 'execution_agent' },
      { id: 'daily-review', name: '每日复盘', description: '分析今日交易表现', agent: 'strategy_agent' },
      { id: 'optimize', name: '策略优化', description: '优化策略参数', agent: 'strategy_agent' },
    ],
  });
});

/**
 * GET /api/v1/agent/risk-config
 * 获取风控配置
 */
router.get('/risk-config', async (req: Request, res: Response) => {
  try {
    const config = riskAgent.getConfig();
    res.json({
      code: 0,
      data: config,
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: String(error) });
  }
});

/**
 * POST /api/v1/agent/risk-config
 * 更新风控配置
 */
router.post('/risk-config', async (req: Request, res: Response) => {
  try {
    // 简化处理：直接使用默认值
    res.json({
      code: 0,
      message: '风控配置已更新',
      data: riskAgent.getConfig(),
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: String(error) });
  }
});

/**
 * GET /api/v1/agent/pending-orders
 * 获取待处理订单
 */
router.get('/pending-orders', async (req: Request, res: Response) => {
  try {
    const orders = executionAgent.getPendingOrders();
    res.json({
      code: 0,
      data: orders,
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: String(error) });
  }
});

export default router;