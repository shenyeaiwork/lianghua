/**
 * @file realtimeMarket.ts
 * @description WebSocket 实时行情订阅服务
 */
import { EventEmitter } from 'events';
import { getQuote as fetchQuote, getCacheStats } from './marketDataProvider.js';

export interface Quote {
  symbol: string;
  lastDone: number;
  prevClose: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  turnover: number;
  timestamp: number;
}

export interface MarketEvent {
  type: 'quote' | 'error' | 'connected' | 'disconnected';
  symbol?: string;
  data?: Quote;
  error?: string;
}

import { PriceData } from './technicalIndicators.js';

class RealtimeMarketService extends EventEmitter {
  private subscriptions: Set<string> = new Set();
  private isConnected: boolean = false;
  private pollInterval: NodeJS.Timeout | null = null;
  private pollIntervalMs: number = 5000; // 5秒轮询间隔（比 Cron 快很多）
  private priceHistory: Map<string, PriceData[]> = new Map(); // 保存历史价格数据
  private maxHistorySize: number = 100; // 最多保存100个数据点

  constructor() {
    super();
  }

  /**
   * 启动实时行情服务
   */
  start(): void {
    if (this.isConnected) return;
    
    console.log('[RealtimeMarket] 启动实时行情服务...');
    this.isConnected = true;
    this.emit('connected');
    
    // 启动轮询（因为 LongBridge Python SDK 的 WebSocket 可能需要额外配置）
    this.startPolling();
  }

  /**
   * 停止服务
   */
  stop(): void {
    console.log('[RealtimeMarket] 停止实时行情服务...');
    this.isConnected = false;
    
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    
    this.emit('disconnected');
  }

  /**
   * 订阅股票
   */
  subscribe(symbols: string[]): void {
    for (const symbol of symbols) {
      this.subscriptions.add(symbol);
      console.log(`[RealtimeMarket] 订阅: ${symbol}`);
    }
  }

  /**
   * 取消订阅
   */
  unsubscribe(symbols: string[]): void {
    for (const symbol of symbols) {
      this.subscriptions.delete(symbol);
      console.log(`[RealtimeMarket] 取消订阅: ${symbol}`);
    }
  }

  /**
   * 获取当前订阅列表
   */
  getSubscriptions(): string[] {
    return Array.from(this.subscriptions);
  }

  /**
   * 获取连接状态
   */
  getStatus(): { connected: boolean; subscriptions: number } {
    return {
      connected: this.isConnected,
      subscriptions: this.subscriptions.size,
    };
  }

  /**
   * 获取股票的历史价格数据（用于技术分析）
   */
  getHistory(symbol: string, limit: number = 50): PriceData[] {
    const history = this.priceHistory.get(symbol) || [];
    return history.slice(-limit);
  }

  /**
   * 获取所有订阅股票的历史数据
   */
  getAllHistory(limit: number = 50): Map<string, PriceData[]> {
    const result = new Map<string, PriceData[]>();
    for (const symbol of this.subscriptions) {
      result.set(symbol, this.getHistory(symbol, limit));
    }
    return result;
  }

  /**
   * 添加历史数据点（内部使用）
   */
  private addToHistory(symbol: string, quote: Quote): void {
    const priceData: PriceData = {
      timestamp: quote.timestamp,
      open: quote.open,
      high: quote.high,
      low: quote.low,
      close: quote.lastDone,
      volume: quote.volume,
    };

    let history = this.priceHistory.get(symbol) || [];
    history.push(priceData);

    // 保持历史数据在限制内
    if (history.length > this.maxHistorySize) {
      history = history.slice(-this.maxHistorySize);
    }

    this.priceHistory.set(symbol, history);
  }

  /**
   * 手动获取单个股票价格（使用多源行情提供者）
   */
  async getQuote(symbol: string): Promise<Quote | null> {
    try {
      const data = await fetchQuote(symbol);
      if (!data) {
        console.warn(`[RealtimeMarket] ${symbol} 行情获取失败`);
        return null;
      }

      const quote: Quote = {
        symbol: data.symbol,
        lastDone: data.price,
        prevClose: data.price - data.change,
        open: data.open,
        high: data.high,
        low: data.low,
        volume: data.volume,
        turnover: data.amount,
        timestamp: data.timestamp,
      };

      this.emit('quote', { type: 'quote', symbol, data: quote });
      this.addToHistory(symbol, quote);
      return quote;
    } catch (error: any) {
      console.error(`[RealtimeMarket] 获取 ${symbol} 行情失败:`, error.message);
      return null;
    }
  }

  /**
   * 批量获取所有订阅股票的行情
   */
  async fetchAllQuotes(): Promise<Map<string, Quote>> {
    const results = new Map<string, Quote>();
    
    for (const symbol of this.subscriptions) {
      const quote = await this.getQuote(symbol);
      if (quote) {
        results.set(symbol, quote);
      }
    }
    
    return results;
  }

  /**
   * 启动轮询
   */
  private startPolling(): void {
    if (this.pollInterval) return;

    this.pollInterval = setInterval(async () => {
      if (!this.isConnected || this.subscriptions.size === 0) return;

      try {
        const quotes = await this.fetchAllQuotes();
        
        // 触发价格更新事件
        for (const [symbol, quote] of quotes) {
          this.emit('priceUpdate', { type: 'quote', symbol, data: quote });
        }
      } catch (error: any) {
        console.error('[RealtimeMarket] 轮询错误:', error.message);
      }
    }, this.pollIntervalMs);

    console.log(`[RealtimeMarket] 轮询已启动，间隔 ${this.pollIntervalMs}ms`);
  }

  /**
   * 设置轮询间隔（毫秒）
   */
  setPollInterval(ms: number): void {
    this.pollIntervalMs = ms;
    
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
      this.startPolling();
    }
  }
}

// 导出单例
export const realtimeMarket = new RealtimeMarketService();
export default realtimeMarket;
