/**
 * @file gridStrategy.ts
 * @description 网格交易策略
 */

import { SignalResult } from '../signalGenerator.js';

interface GridParams {
  gridRange?: number;    // 网格范围，默认 5%
  gridLevels?: number;   // 网格档位，默认 10
  positionSize?: number; // 每次买卖数量，默认 10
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
      positionSize = 10,  // 改小仓位，方便模拟
    } = params;

    const signals: SignalResult[] = [];
    const range = gridRange;
    const levels = gridLevels;
    
    // 网格间距
    const gridSize = price * range / levels;
    
    // 生成网格档位信号
    for (let i = 0; i <= levels; i++) {
      const gridPrice = price * (1 - range) + (gridSize * i * 2);
      
      // 当前价格接近某档时触发
      const distance = Math.abs(price - gridPrice) / price;
      if (distance < 0.02) {  // 距离2%以内触发
        // 空仓时：价格低于网格线 → 买入
        // 持仓时：价格高于网格线 → 卖出
        const direction = gridPrice <= price ? 'buy' : 'sell';
        
        signals.push({
          symbol,
          direction,
          strength: 0.75 + Math.random() * 0.15,
          price: gridPrice,
          reason: `网格第${i}档 ${direction === 'buy' ? '买入' : '卖出'}`,
          strategy: 'grid',
          expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),  // 2小时过期
          metadata: {
            gridLevel: i,
            gridSize,
            gridPrice,
            currentPrice: price,
            distance: `${(distance * 100).toFixed(2)}%`,
            positionSize,
          },
        });
      }
    }
    
    return signals;
  },
};
