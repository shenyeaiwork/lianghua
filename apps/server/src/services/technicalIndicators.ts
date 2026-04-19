/**
 * @file technicalIndicators.ts
 * @description 技术指标计算模块
 */

export interface PriceData {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TechnicalIndicators {
  rsi: number;
  macd: MACDResult;
  bollingerBands: BollingerBandsResult;
  volumeAnalysis: VolumeAnalysis;
  supportResistance: SupportResistance;
}

export interface MACDResult {
  macd: number;
  signal: number;
  histogram: number;
  trend: 'bullish' | 'bearish' | 'neutral';
}

export interface BollingerBandsResult {
  upper: number;
  middle: number;
  lower: number;
  bandwidth: number;
  position: number; // 当前价格在布林带中的位置 0-1
}

export interface VolumeAnalysis {
  volumeRatio: number; // 与平均成交量的比值
  trend: 'increasing' | 'decreasing' | 'stable';
  anomaly: boolean;
}

export interface SupportResistance {
  support: number[];
  resistance: number[];
}

/**
 * 计算 RSI (相对强弱指标)
 * @param prices 价格数组
 * @param period 周期，默认14
 */
export function calculateRSI(prices: number[], period: number = 14): number {
  if (prices.length < period + 1) {
    return 50; // 数据不足返回中性值
  }

  let gains = 0;
  let losses = 0;

  // 计算平均涨跌幅
  for (let i = prices.length - period; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];
    if (change > 0) {
      gains += change;
    } else {
      losses += Math.abs(change);
    }
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) {
    return 100; // 没有损失，极度强势
  }

  const rs = avgGain / avgLoss;
  const rsi = 100 - (100 / (1 + rs));

  return Math.round(rsi * 100) / 100;
}

/**
 * 计算 EMA (指数移动平均)
 */
function calculateEMA(prices: number[], period: number): number {
  if (prices.length < period) {
    return prices[prices.length - 1];
  }

  const multiplier = 2 / (period + 1);
  let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < prices.length; i++) {
    ema = (prices[i] - ema) * multiplier + ema;
  }

  return ema;
}

/**
 * 计算 MACD
 */
export function calculateMACD(
  prices: number[],
  fastPeriod: number = 12,
  slowPeriod: number = 26,
  signalPeriod: number = 9
): MACDResult {
  if (prices.length < slowPeriod + signalPeriod) {
    return {
      macd: 0,
      signal: 0,
      histogram: 0,
      trend: 'neutral',
    };
  }

  const fastEMA = calculateEMA(prices, fastPeriod);
  const slowEMA = calculateEMA(prices, slowPeriod);
  const macdLine = fastEMA - slowEMA;

  // 计算信号线 (MACD的EMA)
  const macdValues: number[] = [];
  for (let i = slowPeriod; i < prices.length; i++) {
    macdValues.push(prices[i] - calculateEMA(prices.slice(0, i + 1), slowPeriod));
  }

  const signalLine = calculateEMA(macdValues, signalPeriod);
  const histogram = macdLine - signalLine;

  let trend: 'bullish' | 'bearish' | 'neutral' = 'neutral';
  if (histogram > 0 && histogram > histogram * 0.1) {
    trend = 'bullish';
  } else if (histogram < 0 && histogram < histogram * 0.1) {
    trend = 'bearish';
  }

  return {
    macd: Math.round(macdLine * 100) / 100,
    signal: Math.round(signalLine * 100) / 100,
    histogram: Math.round(histogram * 100) / 100,
    trend,
  };
}

/**
 * 计算布林带
 */
export function calculateBollingerBands(
  prices: number[],
  period: number = 20,
  stdDev: number = 2
): BollingerBandsResult {
  if (prices.length < period) {
    const lastPrice = prices[prices.length - 1];
    return {
      upper: lastPrice * 1.02,
      middle: lastPrice,
      lower: lastPrice * 0.98,
      bandwidth: 0.04,
      position: 0.5,
    };
  }

  const slice = prices.slice(-period);
  const sma = slice.reduce((a, b) => a + b, 0) / period;

  // 计算标准差
  const squaredDiffs = slice.map((p) => Math.pow(p - sma, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / period;
  const standardDeviation = Math.sqrt(variance);

  const upper = sma + standardDeviation * stdDev;
  const lower = sma - standardDeviation * stdDev;
  const bandwidth = ((upper - lower) / sma) * 100;

  // 计算当前价格在布林带中的位置
  const lastPrice = prices[prices.length - 1];
  let position = (lastPrice - lower) / (upper - lower);
  position = Math.max(0, Math.min(1, position));

  return {
    upper: Math.round(upper * 100) / 100,
    middle: Math.round(sma * 100) / 100,
    lower: Math.round(lower * 100) / 100,
    bandwidth: Math.round(bandwidth * 100) / 100,
    position: Math.round(position * 100) / 100,
  };
}

/**
 * 成交量分析
 */
export function analyzeVolume(volumes: number[]): VolumeAnalysis {
  if (volumes.length < 20) {
    return {
      volumeRatio: 1,
      trend: 'stable',
      anomaly: false,
    };
  }

  const recentVolumes = volumes.slice(-20);
  const avgVolume = recentVolumes.reduce((a, b) => a + b, 0) / 20;
  const lastVolume = volumes[volumes.length - 1];
  const volumeRatio = lastVolume / avgVolume;

  // 判断成交量趋势
  const recentTrend = recentVolumes.slice(-5);
  const olderTrend = recentVolumes.slice(-10, -5);
  const recentAvg = recentTrend.reduce((a, b) => a + b, 0) / 5;
  const olderAvg = olderTrend.reduce((a, b) => a + b, 0) / 5;

  let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
  if (recentAvg > olderAvg * 1.2) {
    trend = 'increasing';
  } else if (recentAvg < olderAvg * 0.8) {
    trend = 'decreasing';
  }

  // 判断是否异常
  const anomaly = volumeRatio > 2 || volumeRatio < 0.3;

  return {
    volumeRatio: Math.round(volumeRatio * 100) / 100,
    trend,
    anomaly,
  };
}

/**
 * 计算支撑位和阻力位
 */
export function calculateSupportResistance(prices: number[]): SupportResistance {
  if (prices.length < 20) {
    const lastPrice = prices[prices.length - 1];
    return {
      support: [lastPrice * 0.95, lastPrice * 0.90],
      resistance: [lastPrice * 1.05, lastPrice * 1.10],
    };
  }

  const support: number[] = [];
  const resistance: number[] = [];

  // 简单方法：使用近期低点和高点
  const recentPrices = prices.slice(-20);
  const low = Math.min(...recentPrices);
  const high = Math.max(...recentPrices);
  const lastPrice = prices[prices.length - 1];

  // 支撑位
  support.push(Math.round(low * 100) / 100);
  support.push(Math.round((low + lastPrice) / 2 * 100) / 100);

  // 阻力位
  resistance.push(Math.round((high + lastPrice) / 2 * 100) / 100);
  resistance.push(Math.round(high * 100) / 100);

  return { support, resistance };
}

/**
 * 计算所有技术指标
 */
export function calculateAllIndicators(priceData: PriceData[]): TechnicalIndicators {
  if (priceData.length < 2) {
    throw new Error('需要至少2个数据点');
  }

  const closes = priceData.map((p) => p.close);
  const volumes = priceData.map((p) => p.volume);
  const lastPrice = closes[closes.length - 1];

  return {
    rsi: calculateRSI(closes),
    macd: calculateMACD(closes),
    bollingerBands: calculateBollingerBands(closes),
    volumeAnalysis: analyzeVolume(volumes),
    supportResistance: calculateSupportResistance(closes),
  };
}

/**
 * 生成市场摘要（用于AI分析）
 */
export function generateMarketSummary(
  symbol: string,
  priceData: PriceData[],
  indicators: TechnicalIndicators
): string {
  const last = priceData[priceData.length - 1];
  const prev = priceData[priceData.length - 2];
  const priceChange = ((last.close - prev.close) / prev.close) * 100;

  return `
股票: ${symbol}
当前价格: $${last.close.toFixed(2)}
日涨跌: ${priceChange >= 0 ? '+' : ''}${priceChange.toFixed(2)}%
开盘: $${last.open.toFixed(2)}
最高: $${last.high.toFixed(2)}
最低: $${last.low.toFixed(2)}
成交量: ${(last.volume / 1000000).toFixed(2)}M

技术指标:
- RSI(14): ${indicators.rsi.toFixed(2)} ${indicators.rsi > 70 ? '(超买)' : indicators.rsi < 30 ? '(超卖)' : ''}
- MACD: ${indicators.macd.macd.toFixed(2)} (信号: ${indicators.macd.signal.toFixed(2)}, 直方图: ${indicators.macd.histogram.toFixed(2)}) [${indicators.macd.trend}]
- 布林带: 上轨$${indicators.bollingerBands.upper.toFixed(2)} / 中轨$${indicators.bollingerBands.middle.toFixed(2)} / 下轨$${indicators.bollingerBands.lower.toFixed(2)}
- 当前位置: ${(indicators.bollingerBands.position * 100).toFixed(0)}% (0%=下轨, 100%=上轨)

成交量分析:
- 量比: ${indicators.volumeAnalysis.volumeRatio.toFixed(2)}x
- 趋势: ${indicators.volumeAnalysis.trend}
- 异常: ${indicators.volumeAnalysis.anomaly ? '是' : '否'}

支撑位: $${indicators.supportResistance.support.join(', $')}
阻力位: $${indicators.supportResistance.resistance.join(', $')}
`.trim();
}
