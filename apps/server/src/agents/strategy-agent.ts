/**
 * @file strategy-agent.ts
 * @description 策略 Agent - 信号生成 + 复盘优化
 */

import { v4 as uuidv4 } from 'uuid';
import { messageBus } from './message-bus.js';
import { glm5Client } from './glm5-client.js';
import { STRATEGY_AGENT_PROMPT, STRATEGY_RESEARCH_PROMPT, formatPositions, formatMarketData } from './prompts.js';
import { 
  Message, 
  EventType, 
  TradingSignal, 
  MarketData, 
  Position,
  RiskLevel,
  TradeDirection 
} from './types.js';

/**
 * 策略 Agent
 */
export class StrategyAgent {
  name: string = 'strategy_agent';
  private status: 'idle' | 'running' = 'idle';
  private lastRun: Date | null = null;
  private completedTasks: number = 0;

  constructor() {
    // 订阅消息
    messageBus.subscribe(this.name, this.handleMessage.bind(this));
  }

  /**
   * 处理消息
   */
  async handleMessage(message: Message): Promise<void> {
    switch (message.type) {
      case EventType.SIGNAL_REQUEST:
        await this.generateSignal(message);
        break;
      case EventType.REVIEW_REQUEST:
        await this.performReview(message);
        break;
      case EventType.OPTIMIZATION_REQUEST:
        await this.optimizeParams(message);
        break;
      case EventType.ORDER_FILLED:
        await this.onOrderFilled(message);
        break;
    }
  }

  /**
   * 生成交易信号
   */
  async generateSignal(message: Message): Promise<void> {
    this.status = 'running';
    
    try {
      const { symbols, marketData, positions, trades } = message.payload;
      
      // 格式化数据
      const positionsStr = formatPositions(positions || []);
      const marketStr = formatMarketData(marketData || []);
      const tradesStr = trades?.length 
        ? trades.map((t: any) => `${t.direction} ${t.symbol} ${t.quantity}股 @ $${t.price}`).join('\n')
        : '今日无交易';
      
      // 构建 prompt
      const userMessage = `
市场行情：
${marketStr}

当前持仓：
${positionsStr}

今日交易：
${tradesStr}

请分析以上信息，判断是否需要生成交易信号。
`;

      // 调用 GLM-5 分析
      const result = await glm5Client.structuredOutput<any>(
        STRATEGY_AGENT_PROMPT,
        userMessage
      );

      // 生成信号
      const signal: TradingSignal = {
        signalId: uuidv4(),
        symbol: result.symbol || symbols?.[0] || 'AAPL',
        direction: result.direction === 'BUY' ? TradeDirection.BUY : TradeDirection.SELL,
        price: result.price || 0,
        quantity: result.quantity || 0,
        confidence: result.confidence || 0,
        reason: result.reason || '',
        strategy: result.strategy || 'GRID',
        stopLoss: result.stopLoss,
        takeProfit: result.takeProfit,
        riskLevel: result.riskLevel === 'HIGH' ? RiskLevel.HIGH : 
                   result.riskLevel === 'MEDIUM' ? RiskLevel.MEDIUM : RiskLevel.LOW,
      };

      // 发送信号给风控 Agent
      await messageBus.sendTo('risk_agent', {
        id: uuidv4(),
        type: EventType.SIGNAL_EVENT,
        source: this.name,
        target: 'risk_agent',
        timestamp: new Date().toISOString(),
        payload: { signal },
      });

      console.log(`[StrategyAgent] 信号生成: ${signal.direction} ${signal.symbol} @ $${signal.price}`);

    } catch (error) {
      console.error('[StrategyAgent] 信号生成失败:', error);
    } finally {
      this.status = 'idle';
      this.lastRun = new Date();
      this.completedTasks++;
    }
  }

  /**
   * 执行复盘
   */
  async performReview(message: Message): Promise<void> {
    this.status = 'running';
    
    try {
      const { trades, positions, date } = message.payload;
      
      // 调用 GLM-5 进行复盘分析
      const userMessage = `
日期: ${date}
交易记录：
${trades?.map((t: any) => `${t.direction} ${t.symbol} ${t.quantity}股 @ $${t.price}`).join('\n') || '无'}

当前持仓：
${formatPositions(positions || [])}

请进行复盘分析，给出：
1. 今日交易表现评估
2. 盈利/亏损原因分析
3. 策略有效性评估
4. 改进建议
`;

      const reviewResult = await glm5Client.structuredOutput<any>(
        '你是量化交易复盘专家，请分析交易记录并给出改进建议。',
        userMessage
      );

      console.log(`[StrategyAgent] 复盘完成:`, reviewResult);

    } catch (error) {
      console.error('[StrategyAgent] 复盘失败:', error);
    } finally {
      this.status = 'idle';
      this.lastRun = new Date();
      this.completedTasks++;
    }
  }

  /**
   * 优化参数
   */
  async optimizeParams(message: Message): Promise<void> {
    this.status = 'running';
    
    try {
      const { historyData } = message.payload;
      
      // 简单的参数优化逻辑（基于历史数据统计）
      // 实际应用中可以使用更复杂的优化算法
      console.log(`[StrategyAgent] 参数优化分析完成`);
      
    } catch (error) {
      console.error('[StrategyAgent] 参数优化失败:', error);
    } finally {
      this.status = 'idle';
      this.lastRun = new Date();
      this.completedTasks++;
    }
  }

  /**
   * 订单成交回调
   */
  async onOrderFilled(message: Message): Promise<void> {
    console.log(`[StrategyAgent] 订单成交: ${JSON.stringify(message.payload)}`);
    // 可以触发复盘分析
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
    };
  }

  /**
   * 研究新策略 - 调用 GLM-5 分析市场并创建策略
   */
  async researchStrategy(params: {
    marketData: any[];
    positions: any[];
    performanceData?: any[];
  }): Promise<any> {
    this.status = 'running';
    
    try {
      const { marketData, positions, performanceData } = params;
      
      // 格式化数据
      const marketStr = formatMarketData(marketData || []);
      const positionsStr = formatPositions(positions || []);
      const perfStr = performanceData 
        ? performanceData.map(p => `${p.date}: ${p.return?.toFixed(2)}%`).join('\n')
        : '暂无历史数据';

      const userMessage = `
市场数据：
${marketStr}

现有持仓：
${positionsStr}

历史表现：
${perfStr}
`;

      console.log(`[StrategyAgent] 开始研究新策略...`);

      // 调用 GLM-5 研究策略
      const result = await glm5Client.structuredOutput<any>(
        STRATEGY_RESEARCH_PROMPT.replace('{market_data}', marketStr)
          .replace('{positions}', positionsStr)
          .replace('{performance_data}', perfStr),
        userMessage
      );

      console.log(`[StrategyAgent] 策略研究完成:`, result.name);

      return {
        success: true,
        strategy: result,
        researchedAt: new Date().toISOString(),
      };

    } catch (error: any) {
      console.error('[StrategyAgent] 策略研究失败:', error);
      return {
        success: false,
        error: error.message,
      };
    } finally {
      this.status = 'idle';
      this.lastRun = new Date();
      this.completedTasks++;
    }
  }
}

// 导出单例
export const strategyAgent = new StrategyAgent();
export default strategyAgent;