/**
 * @file gridStrategy.ts
 * @description 网格交易策略
 */

import { SignalResult } from '../signalGenerator.js';

interface GridParams {
  gridRange?: number;    // 网格范围，默认 5%
  gridLevels?: number;   // 网格档位，默认 10
  positionSize?: number; // 每次买卖数量，默认 100
  referencePrice?: number; // 参考价格，为空则用当前价格
}

interface GenerateContext {
  symbol: string;
  price: number;
  history: number[];
  params?: GridParams;
}

/**
 * 网格交易策略
 * 价格触及网格线时触发买卖信号
 */
export const gridStrategy = {
  name: 'grid',
  
  generate(context: GenerateContext): SignalResult[] {
    const { symbol, price, params = {} } = context;
    const {
      gridRange = 0.05,
      gridLevels = 10,
      positionSize = 100,
    } = params;

    const signals: SignalResult[] = [];
    const range = gridRange; // 5%
    const levels = gridLevels; // 10档
    
    // 以当前价格为中心，计算上下网格线
    const upperBound = price * (1 + range);
    const lowerBound = price * (1 - range);
    const gridSize = (upperBound - lowerBound) / levels;
    
    // 模拟：检查当前价格是否接近某个网格线
    // 实际应该根据历史价格变动来触发
    const gridOffset = ((price - lowerBound) / gridSize) % 1;
    
    // 如果接近网格线，触发信号
    // 简化逻辑：价格在下半区触发买入，上半区触发卖出
    if (gridOffset < 0.1 || gridOffset > 0.9) {
      const direction = price < (upperBound + lowerBound) / 2 ? 'buy' : 'sell';
      const triggerPrice = direction === 'buy' 
        ? lowerBound + Math.floor((price - lowerBound) / gridSize) * gridSize
        : lowerBound + Math.ceil((price - lowerBound) / gridSize) * gridSize;
      
      signals.push({
        symbol,
        direction,
        strength: 0.7 + Math.random() * 0.2,
        price: triggerPrice,
        reason: `网格第${Math.round(gridOffset * levels)}档${direction === 'buy' ? '买入' : '卖出'}`,
        strategy: 'grid',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        metadata: {
          triggerCondition: `价格触及网格${Math.round(gridOffset * levels)}档`,
          gridLevel: Math.round(gridOffset * levels),
          gridSize,
          positionSize,
        },
      });
    }

    return signals;
  },
};
