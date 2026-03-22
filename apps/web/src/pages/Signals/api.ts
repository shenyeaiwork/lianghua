/**
 * @file Signals API
 */
import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
});

export interface Signal {
  id: string;
  symbol: string;
  direction: 'buy' | 'sell';
  strength: string;
  price: string;
  status: 'pending' | 'executed' | 'cancelled' | 'expired';
  reason: string;
  expiresAt: string;
  createdAt: string;
  metadata: Record<string, any>;
}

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

export async function getSignals(params?: {
  status?: string;
  strategy?: string;
  symbol?: string;
}): Promise<Signal[]> {
  const { data } = await api.get('/signals/', { params });
  return data.data;
}

export async function getSignalStats(): Promise<SignalStats> {
  const { data } = await api.get('/signals/stats/summary');
  return data.data;
}

export async function generateSignals(symbols?: string[], strategies?: string[]): Promise<Signal[]> {
  const { data } = await api.post('/signals/generate', {
    symbols: symbols || ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN'],
    strategies: strategies || ['grid', 'momentum', 'rsi'],
  });
  return data.data;
}

export async function executeSignal(id: string): Promise<void> {
  await api.post(`/signals/${id}/execute`);
}

export async function cancelSignal(id: string): Promise<void> {
  await api.delete(`/signals/${id}`);
}

export async function checkRisk(params: {
  accountId: string;
  symbol: string;
  direction: 'buy' | 'sell';
  price: number;
  quantity: number;
}): Promise<any> {
  const { data } = await api.post('/risk/check', params);
  return data;
}

export async function getRiskStatus(): Promise<any> {
  const { data } = await api.get('/risk/status');
  return data.data;
}
