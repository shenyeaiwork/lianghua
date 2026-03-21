/**
 * @file index.ts
 * @author Claude Code
 * @date 2026-03-21
 * @description 共享类型定义：Account, Position, Order, Quote 等
 */
// Shared types
export type Broker = 'longbridge';

export type AccountType = 'real' | 'sim';

export type AccountStatus = 'active' | 'suspended' | 'closed';

export type OrderDirection = 'buy' | 'sell';

export type OrderType = 'market' | 'limit';

export type OrderStatus = 'pending' | 'filled' | 'partial' | 'cancelled' | 'failed';

export type OrderOrderType = 'strategy' | 'manual';

export type SignalDirection = 'buy' | 'sell';

export type SignalStatus = 'pending' | 'executed' | 'cancelled' | 'expired';

export type StrategyType = 'trend' | 'mean_reversion' | 'breakout' | 'ai';

export type StrategyStatus = 'active' | 'inactive' | 'testing';

export type AgentRole = 'trader' | 'optimizer';

export type AgentStatus = 'idle' | 'running' | 'paused' | 'stopped' | 'error';

export type AgentLogLevel = 'debug' | 'info' | 'warn' | 'error';

export type AgentLogCategory = 'system' | 'trading' | 'analysis' | 'optimization';

export type AgentTaskType = 'analyze' | 'trade' | 'optimize' | 'review';

export type AgentTaskStatus = 'pending' | 'running' | 'completed' | 'failed';

export type BacktestStatus = 'running' | 'completed' | 'failed';

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// WebSocket types
export type WSClientMessage =
  | { type: 'subscribe'; channel: string }
  | { type: 'unsubscribe'; channel: string }
  | { type: 'agent_command'; agentId: string; command: 'start' | 'stop' | 'pause' };

export type WSServerMessage =
  | { type: 'market_update'; data: MarketData }
  | { type: 'position_update'; data: PositionData }
  | { type: 'order_update'; data: OrderData }
  | { type: 'agent_status'; agentId: string; status: AgentStatus }
  | { type: 'agent_log'; agentId: string; log: AgentLogData }
  | { type: 'signal'; data: SignalData };

export interface MarketData {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  timestamp: number;
}

export interface PositionData {
  symbol: string;
  name: string;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  marketValue: number;
  floatPnl: number;
  realizedPnl: number;
  positionPnl: number;
  ratio: number;
}

export interface OrderData {
  id: string;
  symbol: string;
  name: string;
  direction: OrderDirection;
  type: OrderType;
  price?: number;
  quantity: number;
  filledQty: number;
  avgPrice?: number;
  status: OrderStatus;
  orderType: OrderOrderType;
  submittedAt?: string;
  filledAt?: string;
}

export interface SignalData {
  id: string;
  strategyId: string;
  symbol: string;
  direction: SignalDirection;
  strength: number;
  price?: number;
  status: SignalStatus;
  reason?: string;
  createdAt: string;
}

export interface AgentLogData {
  id: string;
  agentId: string;
  level: AgentLogLevel;
  category: AgentLogCategory;
  message: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}
