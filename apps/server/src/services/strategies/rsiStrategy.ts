/**
 * @file rsiStrategy.ts
 * @description RSI 超买超卖策略
 */

import { SignalResult } from '../signalGenerator.js';

interface RSIParams {
  period?: number;      // RSI周期，默认 14
  oversold?: number;    // 超卖阈值，默认 30
  overbought?: number;  // 超买阈值，默认 70
}

interface GenerateContext {
  symbol: string;
  price: number;
  history: number[];
  params?: RSIParams;
}

/**
 * 计算 RSI
 */
function calculateRSI(prices: number[], period: number): number {
  if (prices.length < period + 1) return 50;

  let gains = 0;
  let losses = 0;

  // 计算平均涨跌幅
  for (let i = prices.length - period; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];
    if (change > 0) gains += change;
    else losses += Math.abs(change);
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

/**
 * RSI 超买超卖策略
 * RSI < 30 超卖 -> 买入信号
 * RSI > 70 超买 -> 卖出信号
 */
export const rsiStrategy = {
  name: 'rsi',
  
  generate(context: GenerateContext): SignalResult[] {
    const { symbol, price, history, params = {} } = context;
    const { period = 14, oversold = 30, overbought = 70 } = params;

    const signals: SignalResult[] = [];
    
    if (history.length < period + 1) {
      return signals;
    }

    const rsi = calculateRSI(history, period);
    
    // RSI 超卖 -> 买入
    if (rsi < oversold) {
      signals.push({
        symbol,
        direction: 'buy',
        strength: (oversold - rsi) / oversold * 0.5 + 0.4, // 0.4-0.9
        price,
        reason: `RSI超卖(${rsi.toFixed(1)} < ${oversold})`,
        strategy: 'rsi',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        metadata: {
          triggerCondition: `RSI < ${oversold}`,
          rsi,
          period,
          oversold,
          overbought,
        },
      });
    }
    
    // RSI 超买 -> 卖出
    if (rsi > overbought) {
      signals.push({
        symbol,
        direction: 'sell',
        strength: (rsi - overbought) / (100 - overbought) * 0.5 + 0.4, // 0.4-0.9
        price,
        reason: `RSI超买(${rsi.toFixed(1)} > ${overbought})`,
        strategy: 'rsi',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        metadata: {
          triggerCondition: `RSI > ${overbought}`,
          rsi,
          period,
          oversold,
          overbought,
        },
      });
    }

    return signals;
  },
};
