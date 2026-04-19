/**
 * @file execution-agent.ts
 * @description 执行 Agent - 下单执行 + 订单管理
 */

import { v4 as uuidv4 } from 'uuid';
import { messageBus } from './message-bus.js';
import { 
  Message, 
  EventType, 
  ExecutionResult,
  TradingSignal,
  TradeDirection 
} from './types';

/**
 * 执行 Agent
 */
export class ExecutionAgent {
  name: string = 'execution_agent';
  private status: 'idle' | 'running' = 'idle';
  private lastRun: Date | null = null;
  private completedTasks: number = 0;
  private pendingOrders: Map<string, ExecutionResult> = new Map();

  constructor() {
    messageBus.subscribe(this.name, this.handleMessage.bind(this));
  }

  /**
   * 处理消息
   */
  async handleMessage(message: Message): Promise<void> {
    switch (message.type) {
      case EventType.RISK_APPROVED:
        await this.executeTrade(message);
        break;
      case EventType.STOP_LOSS_TRIGGER:
        await this.executeStopLoss(message);
        break;
      case EventType.CANCEL_ORDER:
        await this.cancelOrder(message);
        break;
    }
  }

  /**
   * 执行交易
   */
  async executeTrade(message: Message): Promise<void> {
    this.status = 'running';
    
    try {
      const { signal, approvedQuantity, approvedPrice, warnings } = message.payload;
      
      const orderId = uuidv4();
      const quantity = approvedQuantity || signal.quantity;
      const price = approvedPrice || signal.price;
      
      console.log(`[ExecutionAgent] 开始执行: ${signal.direction} ${signal.symbol} ${quantity}股 @ $${price}`);
      
      // 调用模拟账户交易接口
      const result = await this.submitOrder({
        symbol: signal.symbol,
        direction: signal.direction,
        quantity,
        price,
      });
      
      if (result.status === 'FILLED') {
        // 通知策略 Agent 订单成交
        await messageBus.sendTo('strategy_agent', {
          id: uuidv4(),
          type: EventType.ORDER_FILLED,
          source: this.name,
          target: 'strategy_agent',
          timestamp: new Date().toISOString(),
          payload: {
            ...result,
            signalId: signal.signalId,
            warnings,
          },
        });
        
        // 广播持仓更新
        await messageBus.broadcast({
          id: uuidv4(),
          type: EventType.POSITION_UPDATE,
          source: this.name,
          target: 'all',
          timestamp: new Date().toISOString(),
          payload: {
            symbol: signal.symbol,
            direction: signal.direction,
            quantity: result.filledQuantity,
            price: result.avgPrice,
          },
        });
        
        console.log(`[ExecutionAgent] 订单成交: ${signal.symbol} ${result.filledQuantity}股 @ $${result.avgPrice}`);
        
      } else if (result.status === 'SUBMITTED') {
        // 订单等待成交
        this.pendingOrders.set(result.orderId!, result);
        console.log(`[ExecutionAgent] 订单已提交: ${result.orderId}`);
      }
      
    } catch (error) {
      console.error('[ExecutionAgent] 执行失败:', error);
      
      // 发送失败通知
      await messageBus.sendTo('strategy_agent', {
        id: uuidv4(),
        type: EventType.ORDER_FAILED,
        source: this.name,
        target: 'strategy_agent',
        timestamp: new Date().toISOString(),
        payload: {
          error: String(error),
          originalSignal: message.payload.signal,
        },
      });
    } finally {
      this.status = 'idle';
      this.lastRun = new Date();
      this.completedTasks++;
    }
  }

  /**
   * 执行止损
   */
  async executeStopLoss(message: Message): Promise<void> {
    this.status = 'running';
    
    try {
      const { symbol, triggerPrice, reason } = message.payload;
      
      console.log(`[ExecutionAgent] 执行止损: ${symbol} @ $${triggerPrice} (${reason})`);
      
      // 获取持仓数量
      // 这里应该从数据库或缓存获取
      // 简化处理：假设止损时卖出全部持仓
      
      const result = await this.submitOrder({
        symbol,
        direction: TradeDirection.SELL,
        quantity: 0, // 0 表示全部持仓
        price: triggerPrice,
      });
      
      if (result.status === 'FILLED') {
        console.log(`[ExecutionAgent] 止损完成: ${symbol} ${result.filledQuantity}股 @ $${result.avgPrice}`);
      }
      
    } catch (error) {
      console.error('[ExecutionAgent] 止损执行失败:', error);
    } finally {
      this.status = 'idle';
      this.lastRun = new Date();
    }
  }

  /**
   * 取消订单
   */
  async cancelOrder(message: Message): Promise<void> {
    const { orderId } = message.payload;
    
    if (this.pendingOrders.has(orderId)) {
      this.pendingOrders.delete(orderId);
      console.log(`[ExecutionAgent] 订单已取消: ${orderId}`);
    }
  }

  /**
   * 提交订单到模拟账户
   */
  private async submitOrder(params: {
    symbol: string;
    direction: TradeDirection;
    quantity: number;
    price: number;
  }): Promise<ExecutionResult> {
    const { symbol, direction, quantity, price } = params;
    
    try {
      // 调用模拟账户 API
      const response = await fetch('http://localhost:3002/api/v1/sim/trade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          symbol,
          direction: direction.toLowerCase(),
          quantity: quantity || 1,
          price,
        }),
      });
      
      const data = await response.json();
      
      if (data.code === 0) {
        return {
          status: 'FILLED',
          orderId: data.data?.id || uuidv4(),
          symbol,
          action: direction,
          quantity,
          filledQuantity: quantity,
          avgPrice: price,
          commission: price * quantity * 0.001, // 假设 0.1% 佣金
          timestamp: new Date().toISOString(),
        };
      } else {
        return {
          status: 'FAILED',
          symbol,
          action: direction,
          quantity,
          message: data.message || '余额不足或其他原因',
          timestamp: new Date().toISOString(),
        };
      }
      
    } catch (error) {
      return {
        status: 'FAILED',
        symbol,
        action: direction,
        quantity,
        message: String(error),
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * 获取状态
   */
  getStatus() {
    return {
      name: this.name,
      status: this.status,
      lastRun: this.lastRun?.toISOString() || null,
      completedTasks: this.completedTasks,
      pendingOrders: this.pendingOrders.size,
    };
  }

  /**
   * 获取待处理订单
   */
  getPendingOrders(): ExecutionResult[] {
    return Array.from(this.pendingOrders.values());
  }
}

// 导出单例
export const executionAgent = new ExecutionAgent();
export default executionAgent;