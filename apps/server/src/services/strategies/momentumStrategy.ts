/**
 * @file momentumStrategy.ts
 * @description 动量突破策略
 */

import { SignalResult } from '../signalGenerator.js';

interface MomentumParams {
  period?: number;      // 周期，默认 20
  confirmBars?: number; // 确认K线数，默认 1
}

interface GenerateContext {
  symbol: string;
  price: number;
  history: number[];
  params?: MomentumParams;
}

/**
 * 动量突破策略
 * 价格突破N日高点买入，跌破N日低点卖出
 */
export const momentumStrategy = {
  name: 'momentum',
  
  generate(context: GenerateContext): SignalResult[] {
    const { symbol, price, history, params = {} } = context;
    const { period = 20, confirmBars = 1 } = params;

    const signals: SignalResult[] = [];
    
    if (history.length < period) {
      return signals;
    }

    // 计算N日最高价和最低价
    const recentPrices = history.slice(-period);
    const highest = Math.max(...recentPrices);
    const lowest = Math.min(...recentPrices);
    
    // 检查是否突破
    // 突破高点 -> 买入信号
    // 跌破低点 -> 卖出信号
    const breakoutThreshold = highest * 0.995; // 99.5% of high
    const breakdownThreshold = lowest * 1.005;  // 100.5% of low

    if (price >= breakoutThreshold) {
      signals.push({
        symbol,
        direction: 'buy',
        strength: Math.min(0.95, 0.6 + (price - lowest) / (highest - lowest) * 0.3),
        price,
        reason: `动量突破${period}日高点(${highest.toFixed(2)})`,
        strategy: 'momentum',
        expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        metadata: {
          triggerCondition: `价格突破${period}日高点`,
          period,
          highest,
          lowest,
          confirmBars,
        },
      });
    } else if (price <= breakdownThreshold) {
      signals.push({
        symbol,
        direction: 'sell',
        strength: Math.min(0.95, 0.6 + (highest - price) / (highest - lowest) * 0.3),
        price,
        reason: `动量跌破${period}日低点(${lowest.toFixed(2)})`,
        strategy: 'momentum',
        expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        metadata: {
          triggerCondition: `价格跌破${period}日低点`,
          period,
          highest,
          lowest,
          confirmBars,
        },
      });
    }

    return signals;
  },
};
