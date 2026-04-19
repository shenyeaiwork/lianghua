/**
 * @file types.ts
 * @description Agent 系统类型定义
 */

// 事件类型
export enum EventType {
  // 策略 Agent 事件
  SIGNAL_REQUEST = 'SIGNAL_REQUEST',
  SIGNAL_EVENT = 'SIGNAL_EVENT',
  REVIEW_REQUEST = 'REVIEW_REQUEST',
  OPTIMIZATION_REQUEST = 'OPTIMIZATION_REQUEST',
  
  // 风控 Agent 事件
  RISK_CHECK = 'RISK_CHECK',
  RISK_APPROVED = 'RISK_APPROVED',
  RISK_REJECTED = 'RISK_REJECTED',
  
  // 执行 Agent 事件
  EXECUTE_ORDER = 'EXECUTE_ORDER',
  ORDER_SUBMITTED = 'ORDER_SUBMITTED',
  ORDER_FILLED = 'ORDER_FILLED',
  ORDER_FAILED = 'ORDER_FAILED',
  
  // 执行 Agent 事件
  CANCEL_ORDER = 'CANCEL_ORDER',
  
  // 通用事件
  PRICE_UPDATE = 'PRICE_UPDATE',
  POSITION_UPDATE = 'POSITION_UPDATE',
  STOP_LOSS_TRIGGER = 'STOP_LOSS_TRIGGER',
}

// 交易方向
export enum TradeDirection {
  BUY = 'BUY',
  SELL = 'SELL',
}

// 风险等级
export enum RiskLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

// 消息格式
export interface Message {
  id: string;
  type: EventType;
  source: string;
  target: string;
  timestamp: string;
  payload: Record<string, any>;
  metadata?: Record<string, any>;
}

// 交易信号
export interface TradingSignal {
  signalId: string;
  symbol: string;
  direction: TradeDirection;
  price: number;
  quantity: number;
  confidence: number;
  reason: string;
  strategy: string;
  stopLoss?: number;
  takeProfit?: number;
  riskLevel: RiskLevel;
  analysis?: {
    technical?: string;
    fundamental?: string;
    news?: string;
  };
}

// 风控结果
export interface RiskResult {
  status: 'APPROVED' | 'REJECTED';
  signalId?: string;
  approvedQuantity?: number;
  approvedPrice?: number;
  warnings?: string[];
  rejectionReasons?: RejectionReason[];
  timestamp: string;
}

// 拒绝原因
export interface RejectionReason {
  check: string;
  reason: string;
  limit: string;
  actual: string;
}

// 订单执行结果
export interface ExecutionResult {
  status: 'SUBMITTED' | 'FILLED' | 'FAILED';
  orderId?: string;
  symbol: string;
  action: TradeDirection;
  quantity: number;
  filledQuantity?: number;
  avgPrice?: number;
  commission?: number;
  message?: string;
  errorCode?: string;
  timestamp: string;
}

// 持仓信息
export interface Position {
  symbol: string;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  marketValue: number;
  floatPnl: number;
  floatPnlPct: number;
}

// 账户信息
export interface Account {
  balance: number;
  available: number;
  marketValue: number;
  totalAsset: number;
  currency: string;
}

// Agent 状态
export interface AgentState {
  name: string;
  status: 'idle' | 'running' | 'error';
  lastRun: string | null;
  completedTasks: number;
}

// 风控配置
export interface RiskConfig {
  maxSinglePosition: number;    // 单只最大仓位 (0.2 = 20%)
  maxTotalPosition: number;     // 总仓位上限 (0.95 = 95%)
  singleStopLoss: number;       // 单只止损 (-0.08 = -8%)
  totalStopLoss: number;        // 总止损 (-0.1 = -10%)
  maxDailyTrades: number;      // 日最大交易次数
  minHoldingDays: number;       // 最小持仓天数
  minCashRatio: number;         // 最小现金比例 (0.05 = 5%)
}

// 市场数据
export interface MarketData {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  timestamp: number;
}

// 复盘报告
export interface ReviewReport {
  date: string;
  totalTrades: number;
  winTrades: number;
  lossTrades: number;
  winRate: number;
  totalPnl: number;
  avgPnl: number;
  bestTrade: string;
  worstTrade: string;
  analysis: string;
  suggestions: string[];
}