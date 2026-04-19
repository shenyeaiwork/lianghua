/**
 * @file aiTradingDecision.ts
 * @description AI 交易决策模块 - GLM-5 为主，Minimax 为备选
 */

import { aiRequest } from '../agents/aiRouter.js';
import { 
  TechnicalIndicators, 
  PriceData, 
  generateMarketSummary 
} from './technicalIndicators.js';

export interface TradingDecision {
  action: 'BUY' | 'SELL' | 'WATCH';
  confidence: number; // 0-1
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  positionSize: number; // 建议仓位比例 0-1
  reason: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  analysisTime: Date;
  metadata?: {
    rsi?: number;
    macdTrend?: string;
    bollingerPosition?: number;
    volumeRatio?: number;
  };
}

export interface MarketAnalysisInput {
  symbol: string;
  priceData: PriceData[];
  indicators: TechnicalIndicators;
  currentPrice: number;
  positions?: Array<{
    symbol: string;
    quantity: number;
    avgCost: number;
    currentPrice: number;
  }>;
}

const AI_TRADING_PROMPT = `你是专业的量化交易分析师，负责分析股票并给出交易建议。

## 分析原则
1. 只在有充分理由时给出 BUY 或 SELL 建议
2. 始终设置严格的止损位
3. 考虑风险收益比（R:R至少 1:2）
4. 结合技术分析和市场结构

## 技术分析要点
- RSI > 70 超买，RSI < 30 超卖
- MACD 金叉（看涨），死叉（看跌）
- 价格在布林带上轨可能回调，在下轨可能反弹
- 放量突破可信度更高

## 输出格式（严格JSON）
{
  "action": "BUY|SELL|WATCH",
  "confidence": 0.0-1.0,
  "entryPrice": 数字,
  "stopLoss": 数字,
  "takeProfit": 数字,
  "positionSize": 0.0-1.0,
  "reason": "详细分析理由",
  "riskLevel": "LOW|MEDIUM|HIGH",
  "metadata": {
    "rsi": 数字,
    "macdTrend": "bullish|bearish|neutral",
    "bollingerPosition": 0.0-1.0,
    "volumeRatio": 数字
  }
}

## 注意事项
- 如果市场不明朗或风险大于机会，输出 WATCH
- 止损必须设置在支撑/阻力下方/上方
- 止盈目标至少是止损的2倍
- confidence 低于 0.6 时优先 WATCH`;

/**
 * 使用 AI 分析市场并生成交易决策
 */
export async function makeTradingDecision(
  input: MarketAnalysisInput
): Promise<TradingDecision> {
  const { symbol, priceData, indicators, currentPrice, positions } = input;

  // 生成市场摘要
  const marketSummary = generateMarketSummary(symbol, priceData, indicators);

  // 如果有持仓，添加持仓信息
  let positionInfo = '';
  if (positions && positions.length > 0) {
    positionInfo = '\n\n当前持仓:\n' + positions
      .map((p) => `${p.symbol}: ${p.quantity}股, 均价$${p.avgCost.toFixed(2)}, 现价$${p.currentPrice.toFixed(2)}`)
      .join('\n');
  }

  const userMessage = `
${marketSummary}${positionInfo}

请分析以上数据，给出交易决策。
`;

  try {
    console.log(`[AITrading] 分析 ${symbol}...`);

    // 使用 AI 路由，自动切换 GLM/Minimax
    const response = await aiRequest<any>(
      AI_TRADING_PROMPT,
      userMessage
    );

    if (!response.data) {
      throw new Error(response.error || 'AI 请求失败');
    }

    const result = response.data;
    console.log(`[AITrading] 使用 ${response.source === 'glm' ? 'GLM' : 'Minimax'} 进行分析`);

    // 验证和规范化结果
    const decision: TradingDecision = {
      action: result.action || 'WATCH',
      confidence: Math.max(0, Math.min(1, result.confidence || 0)),
      entryPrice: result.entryPrice || currentPrice,
      stopLoss: result.stopLoss || currentPrice * 0.95,
      takeProfit: result.takeProfit || currentPrice * 1.10,
      positionSize: Math.max(0, Math.min(1, result.positionSize || 0)),
      reason: result.reason || '未提供理由',
      riskLevel: result.riskLevel || 'MEDIUM',
      analysisTime: new Date(),
      metadata: {
        rsi: indicators.rsi,
        macdTrend: indicators.macd.trend,
        bollingerPosition: indicators.bollingerBands.position,
        volumeRatio: indicators.volumeAnalysis.volumeRatio,
      },
    };

    console.log(`[AITrading] 决策: ${decision.action} ${symbol} @ $${decision.entryPrice} (置信度: ${(decision.confidence * 100).toFixed(0)}%)`);

    return decision;

  } catch (error: any) {
    console.error(`[AITrading] 分析失败 ${symbol}:`, error.message);

    // 分析失败时返回观望
    return {
      action: 'WATCH',
      confidence: 0,
      entryPrice: currentPrice,
      stopLoss: currentPrice * 0.95,
      takeProfit: currentPrice * 1.05,
      positionSize: 0,
      reason: `AI分析失败: ${error.message}`,
      riskLevel: 'HIGH',
      analysisTime: new Date(),
    };
  }
}

/**
 * 快速判断（不使用AI，用于高频检查）
 */
export function quickDecision(indicators: TechnicalIndicators, currentPrice: number): {
  action: 'BUY' | 'SELL' | 'WATCH';
  confidence: number;
  reason: string;
} {
  const { rsi, macd, bollingerBands, volumeAnalysis } = indicators;

  let buySignals = 0;
  let sellSignals = 0;
  const reasons: string[] = [];

  // RSI 分析
  if (rsi < 30) {
    buySignals++;
    reasons.push(`RSI超卖(${rsi.toFixed(1)})`);
  } else if (rsi > 70) {
    sellSignals++;
    reasons.push(`RSI超买(${rsi.toFixed(1)})`);
  }

  // MACD 分析
  if (macd.trend === 'bullish') {
    buySignals++;
    reasons.push('MACD金叉');
  } else if (macd.trend === 'bearish') {
    sellSignals++;
    reasons.push('MACD死叉');
  }

  // 布林带分析
  if (bollingerBands.position < 0.2) {
    buySignals++;
    reasons.push('价格触及布林带下轨');
  } else if (bollingerBands.position > 0.8) {
    sellSignals++;
    reasons.push('价格触及布林带上轨');
  }

  // 成交量分析
  if (volumeAnalysis.anomaly && volumeAnalysis.trend === 'increasing') {
    if (buySignals > sellSignals) {
      buySignals++;
      reasons.push('放量上涨');
    } else if (sellSignals > buySignals) {
      sellSignals++;
      reasons.push('放量下跌');
    }
  }

  // 综合判断
  if (buySignals > sellSignals && buySignals >= 2) {
    return {
      action: 'BUY',
      confidence: 0.5 + (buySignals - sellSignals) * 0.15,
      reason: reasons.join(', '),
    };
  } else if (sellSignals > buySignals && sellSignals >= 2) {
    return {
      action: 'SELL',
      confidence: 0.5 + (sellSignals - buySignals) * 0.15,
      reason: reasons.join(', '),
    };
  }

  return {
    action: 'WATCH',
    confidence: 0.3,
    reason: '无明显信号，继续观望',
  };
}
