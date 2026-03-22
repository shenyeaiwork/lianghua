/**
 * @file index.ts
 * @author Claude Code
 * @date 2026-03-21
 * @description API 客户端封装，调用后端 /api/v1 接口
 */
// 生产环境使用相对路径，通过 nginx 代理到后端
// 开发环境 Vite proxy 会将 /api 转发到 localhost:3002
const API_BASE = '/api/v1';

async function fetchJSON<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }
  return response.json();
}

export interface Account {
  accountNo: string;
  balance: number;
  available: number;
  currency: string;
  marketValue: number;
}

export interface Position {
  symbol: string;
  name: string;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  marketValue: number;
  floatPnl: number;
}

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  amount: number;
  timestamp: number;
}

export interface OrderRequest {
  symbol: string;
  direction: 'buy' | 'sell';
  type: 'market' | 'limit';
  price?: number;
  quantity: number;
}

export interface OrderResult {
  orderId: string;
  status: string;
  message?: string;
}

interface ApiResponse<T> {
  code: number;
  data: T;
  message?: string;
}

// 账户 API
export async function getAccount(): Promise<Account> {
  const res = await fetchJSON<ApiResponse<Account>>(`${API_BASE}/account`);
  return res.data;
}

// 持仓 API
export async function getPositions(): Promise<Position[]> {
  const res = await fetchJSON<ApiResponse<Position[]>>(`${API_BASE}/positions`);
  return res.data;
}

// 行情 API
export async function getQuote(symbol: string): Promise<Quote> {
  const res = await fetchJSON<ApiResponse<Quote>>(`${API_BASE}/quote/${symbol}`);
  return res.data;
}

// 下单 API
export async function submitOrder(order: OrderRequest): Promise<OrderResult> {
  const res = await fetchJSON<ApiResponse<OrderResult>>(`${API_BASE}/order`, {
    method: 'POST',
    body: JSON.stringify(order),
  });
  return res.data;
}

// 撤单 API
export async function cancelOrder(orderId: string): Promise<boolean> {
  const res = await fetchJSON<ApiResponse<{ success: boolean }>>(`${API_BASE}/order/${orderId}`, {
    method: 'DELETE',
  });
  return res.data.success;
}

// 订单列表 API
export async function getOrders(): Promise<any[]> {
  const res = await fetchJSON<ApiResponse<any[]>>(`${API_BASE}/orders`);
  return res.data;
}

// 收益曲线 API
export interface EquitySnapshot {
  date: string;
  totalAsset: number;
  marketValue: number;
  balance: number;
  dayReturn: number;
  dayReturnPct: number;
  totalReturn: number;
  totalReturnPct: number;
}

export interface EquityCurveSummary {
  totalReturn: number;
  totalReturnPct: number;
  maxDrawdown: number;
  sharpeRatio: number;
}

export interface EquityCurveData {
  snapshots: EquitySnapshot[];
  summary: EquityCurveSummary;
}

export async function getEquityCurve(days: number = 30): Promise<EquityCurveData> {
  const res = await fetchJSON<ApiResponse<EquityCurveData>>(`${API_BASE}/equity-curve?days=${days}`);
  return res.data;
}

export async function getEquityCurveLatest(): Promise<EquitySnapshot | null> {
  const res = await fetchJSON<ApiResponse<EquitySnapshot | null>>(`${API_BASE}/equity-curve/latest`);
  return res.data;
}

// 信号统计
export interface SignalStats {
  total: number;
  pending: number;
  executed: number;
  cancelled: number;
  todayBuy: number;
  todaySell: number;
  byStrategy: {
    grid: number;
    momentum: number;
    rsi: number;
  };
}

export async function getSignalStats(): Promise<SignalStats> {
  const res = await fetchJSON<ApiResponse<SignalStats>>(`${API_BASE}/signals/stats/summary`);
  return res.data;
}

// 风控状态
export interface RiskStatus {
  totalPosition: number;
  dailyTrades: number;
  rules: {
    maxSinglePosition: number;
    maxTotalPosition: number;
    maxDailyTrades: number;
    singleStopLoss: number;
  };
}

export async function getRiskStatus(): Promise<RiskStatus> {
  const res = await fetchJSON<ApiResponse<RiskStatus>>(`${API_BASE}/risk/status`);
  return res.data;
}
