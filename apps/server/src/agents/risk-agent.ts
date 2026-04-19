/**
 * @file risk-agent.ts
 * @description 风控 Agent - 风险检查 + 交易否决
 */

import { v4 as uuidv4 } from 'uuid';
import { messageBus } from './message-bus.js';
import { RISK_AGENT_PROMPT, formatPositions } from './prompts.js';
import { 
  Message, 
  EventType, 
  RiskResult,
  RiskConfig,
  RiskLevel,
  TradingSignal,
  Position,
  TradeDirection 
} from './types.js';

/**
 * 默认风控配置
 */
const DEFAULT_RISK_CONFIG: RiskConfig = {
  maxSinglePosition: 0.3,      // 30%
  maxTotalPosition: 0.8,         // 80%
  singleStopLoss: -0.08,        // -8%
  totalStopLoss: -0.1,          // -10%
  maxDailyTrades: 10,
  minHoldingDays: 1,
  minCashRatio: 0.05,           // 5%
};

/**
 * 风控 Agent
 */
export class RiskAgent {
  name: string = 'risk_agent';
  private status: 'idle' | 'running' = 'idle';
  private lastRun: Date | null = null;
  private config: RiskConfig;
  private stopLossPrices: Map<string, number> = new Map();
  private dailyTradeCount: number = 0;
  private dailyLoss: number = 0;

  constructor(config?: Partial<RiskConfig>) {
    this.config = { ...DEFAULT_RISK_CONFIG, ...config };
    messageBus.subscribe(this.name, this.handleMessage.bind(this));
  }

  /**
   * 处理消息
   */
  async handleMessage(message: Message): Promise<void> {
    switch (message.type) {
      case EventType.SIGNAL_EVENT:
        await this.checkRisk(message);
        break;
      case EventType.PRICE_UPDATE:
        await this.checkStopLoss(message);
        break;
      case EventType.POSITION_UPDATE:
        await this.updateRiskState(message);
        break;
    }
  }

  /**
   * 风控检查
   */
  async checkRisk(message: Message): Promise<void> {
    this.status = 'running';
    
    try {
      const { signal } = message.payload as { signal: TradingSignal };
      const { positions, totalAsset, available } = message.payload;
      
      const rejectionReasons: RiskResult['rejectionReasons'] = [];
      let warnings: string[] = [];
      
      // 1. 仓位检查
      const positionValue = Number(signal.price) * Number(signal.quantity);
      const positionRatio = positionValue / Number(totalAsset);
      
      if (positionRatio > this.config.maxSinglePosition) {
        rejectionReasons.push({
          check: 'SINGLE_POSITION',
          reason: '单只股票仓位超限',
          limit: `${(this.config.maxSinglePosition * 100).toFixed(0)}%`,
          actual: `${(positionRatio * 100).toFixed(2)}%`,
        });
      }
      
      // 2. 总仓位检查
      const currentTotalPosition = positions?.reduce(
        (sum: number, p: Position) => sum + (Number(p.marketValue) || 0), 0
      ) || 0;
      const totalPositionRatio = (currentTotalPosition + positionValue) / Number(totalAsset);
      
      if (totalPositionRatio > this.config.maxTotalPosition) {
        rejectionReasons.push({
          check: 'TOTAL_POSITION',
          reason: '总仓位超限',
          limit: `${(this.config.maxTotalPosition * 100).toFixed(0)}%`,
          actual: `${(totalPositionRatio * 100).toFixed(2)}%`,
        });
      }
      
      // 3. 现金检查
      if (signal.direction === 'BUY' && positionValue > Number(available)) {
        rejectionReasons.push({
          check: 'INSUFFICIENT_CASH',
          reason: '可用资金不足',
          limit: `$${Number(available).toFixed(2)}`,
          actual: `$${positionValue.toFixed(2)}`,
        });
      }
      
      // 4. 日交易次数检查
      if (this.dailyTradeCount >= this.config.maxDailyTrades) {
        rejectionReasons.push({
          check: 'DAILY_TRADE_LIMIT',
          reason: '日交易次数超限',
          limit: `${this.config.maxDailyTrades}`,
          actual: `${this.dailyTradeCount + 1}`,
        });
      }
      
      // 5. 高风险信号检查
      if (signal.riskLevel === RiskLevel.HIGH) {
        warnings.push('信号风险等级为HIGH，建议谨慎操作');
      }
      
      // 决定是否批准
      const approved = rejectionReasons.length === 0;
      
      if (approved) {
        // 增加日交易计数
        this.dailyTradeCount++;
        
        // 设置止损
        if (signal.direction === TradeDirection.BUY) {
          this.stopLossPrices.set(
            signal.symbol, 
            Number(signal.price) * (1 + this.config.singleStopLoss)
          );
        }
        
        // 发送批准给执行 Agent
        await messageBus.sendTo('execution_agent', {
          id: uuidv4(),
          type: EventType.RISK_APPROVED,
          source: this.name,
          target: 'execution_agent',
          timestamp: new Date().toISOString(),
          payload: {
            signal,
            approvedQuantity: signal.quantity,
            approvedPrice: signal.price,
            warnings,
          },
        });
        
        console.log(`[RiskAgent] 风控批准: ${signal.direction} ${signal.symbol} ${signal.quantity}股 @ $${signal.price}`);
        
      } else {
        // 发送拒绝给策略 Agent
        await messageBus.sendTo('strategy_agent', {
          id: uuidv4(),
          type: EventType.RISK_REJECTED,
          source: this.name,
          target: 'strategy_agent',
          timestamp: new Date().toISOString(),
          payload: {
            signalId: signal.signalId,
            rejectionReasons,
          },
        });
        
        console.log(`[RiskAgent] 风控拒绝: ${signal.symbol} - ${rejectionReasons.map(r => r.reason).join(', ')}`);
      }
      
    } catch (error) {
      console.error('[RiskAgent] 风控检查失败:', error);
    } finally {
      this.status = 'idle';
      this.lastRun = new Date();
    }
  }

  /**
   * 检查止损
   */
  async checkStopLoss(message: Message): Promise<void> {
    const { symbol, price } = message.payload;
    
    const stopPrice = this.stopLossPrices.get(symbol);
    if (!stopPrice) return;
    
    // 检查是否触发止损
    if (price <= stopPrice) {
      console.log(`[RiskAgent] 触发止损: ${symbol} 当前价$${price} <= 止损价$${stopPrice}`);
      
      // 发送止损触发事件给执行 Agent
      await messageBus.sendTo('execution_agent', {
        id: uuidv4(),
        type: EventType.STOP_LOSS_TRIGGER,
        source: this.name,
        target: 'execution_agent',
        timestamp: new Date().toISOString(),
        payload: {
          symbol,
          triggerPrice: price,
          stopPrice,
          reason: 'STOP_LOSS',
        },
      });
      
      // 清除止损记录
      this.stopLossPrices.delete(symbol);
    }
  }

  /**
   * 更新风控状态
   */
  async updateRiskState(message: Message): Promise<void> {
    const { positions, dailyLoss } = message.payload;
    this.dailyLoss = dailyLoss || 0;
    
    // 检查是否触发总止损
    if (this.dailyLoss < this.config.totalStopLoss) {
      console.log(`[RiskAgent] 触发总止损: 日亏损${(this.dailyLoss * 100).toFixed(2)}%`);
      
      // 广播紧急止损事件
      await messageBus.broadcast({
        id: uuidv4(),
        type: EventType.STOP_LOSS_TRIGGER,
        source: this.name,
        target: 'all',
        timestamp: new Date().toISOString(),
        payload: {
          reason: 'TOTAL_STOP_LOSS',
          dailyLoss: this.dailyLoss,
          limit: this.config.totalStopLoss,
        },
      });
    }
  }

  /**
   * 重置日统计
   */
  resetDailyStats(): void {
    this.dailyTradeCount = 0;
    this.dailyLoss = 0;
  }

  /**
   * 获取配置
   */
  getConfig(): RiskConfig {
    return { ...this.config };
  }

  /**
   * 获取状态
   */
  getStatus() {
    return {
      name: this.name,
      status: this.status,
      lastRun: this.lastRun?.toISOString() || null,
      config: this.config,
      dailyTradeCount: this.dailyTradeCount,
    };
  }
}

// 导出单例
export const riskAgent = new RiskAgent();
export default riskAgent;