/**
 * @file realtimeExecutor.ts
 * @description 实时执行引擎 - AI智能分析 + 自动交易
 */

import { EventEmitter } from 'events';
import { conditionEngine, Condition } from './conditionEngine.js';
import { realtimeMarket, Quote } from './realtimeMarket.js';
import { 
  makeTradingDecision, 
  quickDecision,
  TradingDecision,
  MarketAnalysisInput 
} from './aiTradingDecision.js';
import { 
  calculateAllIndicators, 
  PriceData,
  TechnicalIndicators 
} from './technicalIndicators.js';
import { messageBus } from '../agents/message-bus.js';
import { EventType } from '../agents/types.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface RealtimeTradeConfig {
  enabled: boolean;
  autoExecute: boolean;       // 自动执行高置信度信号
  useAIAnalysis: boolean;       // 使用AI深度分析
  aiConfidenceThreshold: number; // AI置信度阈值
  quickDecisionEnabled: boolean; // 启用快速决策
}

class RealtimeExecutor extends EventEmitter {
  private config: RealtimeTradeConfig = {
    enabled: false,
    autoExecute: true,
    useAIAnalysis: true,
    aiConfidenceThreshold: 0.7,  // 置信度 > 0.7 才执行
    quickDecisionEnabled: true,
  };

  private decisionCache: Map<string, { decision: TradingDecision; timestamp: number }> = new Map();
  private cacheTimeout: number = 60000; // 缓存1分钟

  constructor() {
    super();
    this.setupConditionListener();
    this.setupMarketListener();
  }

  /**
   * 设置条件监听（用于AI深度分析）
   */
  private setupConditionListener(): void {
    conditionEngine.on('conditionSatisfied', async (data: any) => {
      if (!this.config.enabled) return;
      
      const { condition, quote } = data;
      console.log(`[RealtimeExecutor] 🚀 条件触发: ${condition.name}`);
      
      // 使用AI进行深度分析
      await this.performAIAnalysis(quote);
    });
  }

  /**
   * 设置市场监听（每次价格更新都进行快速分析）
   */
  private setupMarketListener(): void {
    realtimeMarket.on('priceUpdate', async (event: any) => {
      if (!this.config.enabled) return;
      if (!this.config.quickDecisionEnabled) return;
      
      const { symbol, data: quote } = event;
      if (!quote) return;

      // 快速分析（不调用AI）
      await this.performQuickAnalysis(symbol, quote);
    });
  }

  /**
   * 执行AI深度分析
   */
  private async performAIAnalysis(quote: Quote): Promise<void> {
    if (!this.config.useAIAnalysis) return;

    try {
      console.log(`[RealtimeExecutor] 🤖 AI深度分析 ${quote.symbol}...`);

      // 获取历史数据
      const history = realtimeMarket.getHistory(quote.symbol, 50);
      
      if (history.length < 5) {
        console.log(`[RealtimeExecutor] 数据不足，跳过AI分析`);
        return;
      }

      // 计算技术指标
      const indicators = calculateAllIndicators(history);

      // 获取当前持仓
      const positions = await this.getCurrentPositions();

      // 构建分析输入
      const input: MarketAnalysisInput = {
        symbol: quote.symbol,
        priceData: history,
        indicators,
        currentPrice: quote.lastDone,
        positions,
      };

      // 调用AI决策
      const decision = await makeTradingDecision(input);

      // 保存决策结果
      this.decisionCache.set(quote.symbol, {
        decision,
        timestamp: Date.now(),
      });

      // 发出分析完成事件
      this.emit('aiDecision', {
        symbol: quote.symbol,
        decision,
        indicators,
        quote,
      });

      console.log(`[RealtimeExecutor] AI决策: ${decision.action} ${quote.symbol} @ $${decision.entryPrice} (置信度: ${(decision.confidence * 100).toFixed(0)}%)`);

      // 如果置信度足够高且开启自动执行
      if (decision.confidence >= this.config.aiConfidenceThreshold && this.config.autoExecute) {
        await this.executeBasedOnDecision(decision, quote);
      }

    } catch (error: any) {
      console.error(`[RealtimeExecutor] AI分析失败:`, error.message);
    }
  }

  /**
   * 执行快速分析（不调用AI）
   */
  private async performQuickAnalysis(symbol: string, quote: Quote): Promise<void> {
    try {
      // 获取历史数据
      const history = realtimeMarket.getHistory(symbol, 20);
      
      if (history.length < 5) return;

      // 计算技术指标
      const indicators = calculateAllIndicators(history);

      // 快速决策
      const quick = quickDecision(indicators, quote.lastDone);

      if (quick.action !== 'WATCH') {
        console.log(`[RealtimeExecutor] ⚡ 快速信号: ${quick.action} ${symbol} @ $${quote.lastDone} (${quick.reason})`);
        
        this.emit('quickSignal', {
          symbol,
          action: quick.action,
          confidence: quick.confidence,
          reason: quick.reason,
          quote,
          indicators,
        });

        // 高置信度时触发AI深度分析
        if (quick.confidence >= 0.7) {
          console.log(`[RealtimeExecutor] 高置信度信号，触发AI深度分析...`);
          await this.performAIAnalysis(quote);
        }
      }

    } catch (error: any) {
      // 静默处理快速分析错误
    }
  }

  /**
   * 根据AI决策执行交易
   */
  private async executeBasedOnDecision(decision: TradingDecision, quote: Quote): Promise<void> {
    console.log(`[RealtimeExecutor] 📝 执行交易信号: ${decision.action} ${quote.symbol}`);

    try {
      // 通过消息总线发送信号到风控Agent
      await messageBus.sendTo('risk_agent', {
        id: crypto.randomUUID(),
        type: EventType.SIGNAL_REQUEST,
        source: 'ai_realtime_executor',
        target: 'risk_agent',
        timestamp: new Date().toISOString(),
        payload: {
          symbol: quote.symbol,
          direction: decision.action === 'BUY' ? 'buy' : 'sell',
          price: decision.entryPrice,
          stopLoss: decision.stopLoss,
          takeProfit: decision.takeProfit,
          quantity: Math.floor((decision.positionSize * 10000) / decision.entryPrice), // 按仓位比例计算数量
          reason: decision.reason,
          confidence: decision.confidence,
          riskLevel: decision.riskLevel,
          source: 'ai_analysis',
        },
      });

      this.emit('tradeRequested', {
        symbol: quote.symbol,
        action: decision.action,
        decision,
      });

    } catch (error: any) {
      console.error(`[RealtimeExecutor] 发送交易信号失败:`, error.message);
    }
  }

  /**
   * 获取当前持仓
   */
  private async getCurrentPositions(): Promise<Array<{
    symbol: string;
    quantity: number;
    avgCost: number;
    currentPrice: number;
  }>> {
    try {
      const positions = await prisma.position.findMany({
        where: { account: { accountType: 'sim' } },
      });

      return positions.map((p) => ({
        symbol: p.symbol,
        quantity: p.quantity,
        avgCost: Number(p.avgCost),
        currentPrice: Number(p.currentPrice),
      }));
    } catch (error) {
      return [];
    }
  }

  /**
   * 获取最近一次AI决策
   */
  getRecentDecision(symbol: string): TradingDecision | null {
    const cached = this.decisionCache.get(symbol);
    if (!cached) return null;

    // 检查缓存是否过期
    if (Date.now() - cached.timestamp > this.cacheTimeout) {
      this.decisionCache.delete(symbol);
      return null;
    }

    return cached.decision;
  }

  /**
   * 启动实时交易
   */
  start(): void {
    this.config.enabled = true;
    realtimeMarket.start();
    console.log('[RealtimeExecutor] ✅ AI实时交易引擎已启动');
    console.log(`[RealtimeExecutor] 配置: AI分析=${this.config.useAIAnalysis}, 自动执行=${this.config.autoExecute}, 置信度阈值=${this.config.aiConfidenceThreshold}`);
  }

  /**
   * 停止实时交易
   */
  stop(): void {
    this.config.enabled = false;
    realtimeMarket.stop();
    console.log('[RealtimeExecutor] ⏹️ AI实时交易引擎已停止');
  }

  /**
   * 更新配置
   */
  setConfig(config: Partial<RealtimeTradeConfig>): void {
    this.config = { ...this.config, ...config };
    console.log(`[RealtimeExecutor] 配置已更新:`, this.config);
  }

  /**
   * 获取配置
   */
  getConfig(): RealtimeTradeConfig {
    return { ...this.config };
  }

  /**
   * 获取状态
   */
  getStatus(): any {
    return {
      enabled: this.config.enabled,
      autoExecute: this.config.autoExecute,
      useAIAnalysis: this.config.useAIAnalysis,
      aiConfidenceThreshold: this.config.aiConfidenceThreshold,
      marketService: realtimeMarket.getStatus(),
      conditionEngine: conditionEngine.getStatus(),
      cachedDecisions: this.decisionCache.size,
    };
  }
}

// 导出单例
export const realtimeExecutor = new RealtimeExecutor();
export default realtimeExecutor;
