/**
 * @file conditionEngine.ts
 * @description 条件触发引擎 - 实时监听市场数据并在条件满足时触发
 */

import { EventEmitter } from 'events';
import { Quote, realtimeMarket } from './realtimeMarket.js';

export type ConditionType = 
  | 'price_above'      // 价格高于阈值
  | 'price_below'      // 价格低于阈值
  | 'price_change_pct' // 价格变化百分比
  | 'volume_above'     // 成交量高于阈值
  | 'rsi_above'        // RSI 高于阈值
  | 'rsi_below'        // RSI 低于阈值
  | 'custom';          // 自定义条件

export interface Condition {
  id: string;
  name: string;
  symbol: string;
  type: ConditionType;
  threshold: number;
  operator: '>' | '<' | '>=' | '<=' | '==' | 'between';
  secondaryThreshold?: number; // 用于 between
  enabled: boolean;
  triggeredAt?: Date;
  metadata?: Record<string, any>;
}

export interface ConditionResult {
  conditionId: string;
  symbol: string;
  type: ConditionType;
  currentValue: number;
  threshold: number;
  satisfied: boolean;
  timestamp: Date;
}

class ConditionEngine extends EventEmitter {
  private conditions: Map<string, Condition> = new Map();
  private lastValues: Map<string, number> = new Map(); // 上一次的值

  constructor() {
    super();
    this.setupMarketListener();
  }

  /**
   * 设置市场数据监听
   */
  private setupMarketListener(): void {
    realtimeMarket.on('priceUpdate', (event: any) => {
      if (event.type === 'quote' && event.data) {
        this.checkConditions(event.symbol, event.data);
      }
    });
  }

  /**
   * 添加条件
   */
  addCondition(condition: Condition): void {
    this.conditions.set(condition.id, condition);
    console.log(`[ConditionEngine] 添加条件: ${condition.name} (${condition.symbol})`);
    
    // 订阅该股票（如果还没有订阅）
    realtimeMarket.subscribe([condition.symbol]);
  }

  /**
   * 移除条件
   */
  removeCondition(id: string): void {
    const condition = this.conditions.get(id);
    if (condition) {
      this.conditions.delete(id);
      console.log(`[ConditionEngine] 移除条件: ${condition.name}`);
    }
  }

  /**
   * 获取所有条件
   */
  getConditions(): Condition[] {
    return Array.from(this.conditions.values());
  }

  /**
   * 获取特定股票的条件
   */
  getConditionsBySymbol(symbol: string): Condition[] {
    return Array.from(this.conditions.values())
      .filter(c => c.symbol === symbol);
  }

  /**
   * 启用/禁用条件
   */
  setConditionEnabled(id: string, enabled: boolean): void {
    const condition = this.conditions.get(id);
    if (condition) {
      condition.enabled = enabled;
      console.log(`[ConditionEngine] 条件 ${condition.name} ${enabled ? '启用' : '禁用'}`);
    }
  }

  /**
   * 检查条件
   */
  private checkConditions(symbol: string, quote: Quote): void {
    const conditions = this.getConditionsBySymbol(symbol);
    
    for (const condition of conditions) {
      if (!condition.enabled) continue;
      
      const result = this.evaluateCondition(condition, quote);
      
      if (result.satisfied) {
        console.log(`[ConditionEngine] ✅ 条件满足: ${condition.name}`);
        
        // 触发事件
        this.emit('conditionSatisfied', {
          condition,
          result,
          quote,
        });
        
        // 标记已触发
        condition.triggeredAt = new Date();
        
        // 可以选择触发后禁用（防止重复触发）
        // condition.enabled = false;
      }
    }
  }

  /**
   * 评估条件
   */
  private evaluateCondition(condition: Condition, quote: Quote): ConditionResult {
    let currentValue = 0;
    let satisfied = false;

    switch (condition.type) {
      case 'price_above':
      case 'price_below':
        currentValue = quote.lastDone;
        satisfied = this.compare(currentValue, condition.threshold, condition.operator);
        break;

      case 'price_change_pct':
        if (quote.prevClose > 0) {
          currentValue = ((quote.lastDone - quote.prevClose) / quote.prevClose) * 100;
          satisfied = this.compare(Math.abs(currentValue), condition.threshold, condition.operator);
        }
        break;

      case 'volume_above':
        currentValue = quote.volume;
        satisfied = this.compare(currentValue, condition.threshold, condition.operator);
        break;

      default:
        console.warn(`[ConditionEngine] 未知条件类型: ${condition.type}`);
    }

    // 更新上次值
    this.lastValues.set(`${condition.symbol}_${condition.type}`, currentValue);

    return {
      conditionId: condition.id,
      symbol: condition.symbol,
      type: condition.type,
      currentValue,
      threshold: condition.threshold,
      satisfied,
      timestamp: new Date(),
    };
  }

  /**
   * 比较操作
   */
  private compare(value: number, threshold: number, operator: string): boolean {
    switch (operator) {
      case '>': return value > threshold;
      case '<': return value < threshold;
      case '>=': return value >= threshold;
      case '<=': return value <= threshold;
      case '==': return value === threshold;
      case 'between': return false; // 需要特殊处理
      default: return false;
    }
  }

  /**
   * 创建常用条件
   */
  static createPriceAlert(symbol: string, price: number, direction: 'above' | 'below'): Condition {
    return {
      id: `${symbol}_${direction}_${price}_${Date.now()}`,
      name: `${symbol} 价格${direction === 'above' ? '高于' : '低于'} $${price}`,
      symbol,
      type: direction === 'above' ? 'price_above' : 'price_below',
      threshold: price,
      operator: direction === 'above' ? '>' : '<',
      enabled: true,
    };
  }

  /**
   * 创建价格变化条件
   */
  static createPriceChangeCondition(symbol: string, changePercent: number): Condition {
    return {
      id: `${symbol}_change_${changePercent}_${Date.now()}`,
      name: `${symbol} 价格变化超过 ${changePercent}%`,
      symbol,
      type: 'price_change_pct',
      threshold: Math.abs(changePercent),
      operator: '>=',
      enabled: true,
    };
  }

  /**
   * 获取状态
   */
  getStatus(): { conditions: number; enabled: number } {
    const all = this.getConditions();
    return {
      conditions: all.length,
      enabled: all.filter(c => c.enabled).length,
    };
  }
}

// 导出单例
export const conditionEngine = new ConditionEngine();
export default conditionEngine;
