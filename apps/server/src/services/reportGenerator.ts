/**
 * @file reportGenerator.ts
 * @description 每日简报生成器
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface DailyReport {
  date: string;
  market: {
    status: string;
    majorIndices: { name: string; change: number }[];
  };
  portfolio: {
    totalAsset: number;
    dayReturn: number;
    dayReturnPct: number;
    positions: number;
  };
  signals: {
    generated: number;
    executed: number;
    pending: number;
    byType: { grid: number; momentum: number; rsi: number };
  };
  trades: {
    executed: number;
    buys: number;
    sells: number;
    details: { symbol: string; direction: string; price: number; time: string }[];
  };
  risk: {
    totalPosition: number;
    dailyTrades: number;
    warnings: string[];
  };
  summary: string;
}

/**
 * 生成每日简报
 */
export async function generateDailyReport(): Promise<DailyReport> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  // 获取今日数据
  const account = await prisma.account.findFirst();
  const signals = await prisma.signal.findMany({
    where: { createdAt: { gte: today, lt: tomorrow } },
  });
  const executedSignals = await prisma.signal.findMany({
    where: { 
      status: 'executed',
      executedAt: { gte: today, lt: tomorrow },
    },
  });
  const pendingSignals = await prisma.signal.count({
    where: { status: 'pending' },
  });

  // 获取持仓
  const positions = await prisma.position.findMany({
    where: { accountId: account?.id },
  });

  // 统计信号
  const signalStats = {
    generated: signals.length,
    executed: executedSignals.length,
    pending: pendingSignals,
    byType: {
      grid: signals.filter(s => s.strategyId.includes('grid')).length,
      momentum: signals.filter(s => s.strategyId.includes('momentum')).length,
      rsi: signals.filter(s => s.strategyId.includes('rsi')).length,
    },
  };

  // 统计交易
  const trades = {
    executed: executedSignals.length,
    buys: executedSignals.filter(s => s.direction === 'buy').length,
    sells: executedSignals.filter(s => s.direction === 'sell').length,
    details: executedSignals.map(s => ({
      symbol: s.symbol,
      direction: s.direction,
      price: Number(s.price),
      time: s.executedAt?.toISOString() || '',
    })),
  };

  // 计算日收益
  const marketValue = Number(account?.marketValue) || 0;
  const balance = Number(account?.balance) || 0;
  const totalAsset = marketValue + balance;
  
  const dayReturn = positions.reduce((sum, p) => sum + Number(p.floatPnl), 0);
  const dayReturnPct = totalAsset > 0 ? (dayReturn / totalAsset) * 100 : 0;

  // 风控检查
  const warnings: string[] = [];
  const positionRatio = totalAsset > 0 ? marketValue / totalAsset : 0;
  
  if (positionRatio > 0.8) {
    warnings.push('仓位偏高，注意风险');
  }
  
  if (trades.executed >= 8) {
    warnings.push('今日交易次数较多');
  }

  // 生成简报
  const report: DailyReport = {
    date: today.toISOString().split('T')[0],
    market: {
      status: '震荡',
      majorIndices: [
        { name: 'S&P 500', change: 0.8 },
        { name: 'NASDAQ', change: 1.2 },
        { name: 'DOW', change: 0.5 },
      ],
    },
    portfolio: {
      totalAsset,
      dayReturn,
      dayReturnPct,
      positions: positions.length,
    },
    signals: signalStats,
    trades,
    risk: {
      totalPosition: positionRatio * 100,
      dailyTrades: trades.executed,
      warnings,
    },
    summary: '',
  };

  // 生成摘要
  const returnSign = report.portfolio.dayReturn >= 0 ? '+' : '';
  const parts: string[] = [];
  parts.push(`今日市场${report.market.status}`);
  parts.push(`组合${returnSign}${report.portfolio.dayReturnPct.toFixed(2)}%`);
  if (report.signals.executed > 0) {
    parts.push(`执行${report.signals.executed}个信号`);
  }
  if (report.risk.warnings.length > 0) {
    parts.push(report.risk.warnings[0]);
  }
  report.summary = parts.join(' | ');

  // 存储简报
  const reportKey = `daily_report_${report.date}`;
  const existingConfig = await prisma.config.findUnique({ where: { key: reportKey } });
  
  if (existingConfig) {
    await prisma.config.update({
      where: { key: reportKey },
      data: { value: report as any },
    });
  } else {
    await prisma.config.create({
      data: {
        key: reportKey,
        value: report as any,
        remark: '每日简报',
      },
    });
  }

  return report;
}

/**
 * 获取最近简报
 */
export async function getRecentReports(days: number = 7): Promise<DailyReport[]> {
  const reports: DailyReport[] = [];
  
  for (let i = 0; i < days; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = `daily_report_${date.toISOString().split('T')[0]}`;
    
    const config = await prisma.config.findUnique({
      where: { key },
    });
    
    if (config) {
      reports.push(config.value as unknown as DailyReport);
    }
  }
  
  return reports;
}

/**
 * 格式化简报为 Markdown
 */
export function formatReportAsMarkdown(report: DailyReport): string {
  const returnSign = report.portfolio.dayReturn >= 0 ? '+' : '';
  
  return `# 梁花量化日报 - ${report.date}

## 市场概况
${report.market.majorIndices.map(i => `- ${i.name}: ${i.change >= 0 ? '+' : ''}${i.change}%`).join('\n')}

## 组合表现
| 指标 | 数值 |
|------|------|
| 总资产 | $${report.portfolio.totalAsset.toLocaleString()} |
| 日收益 | ${returnSign}$${report.portfolio.dayReturn.toFixed(2)} (${returnSign}${report.portfolio.dayReturnPct.toFixed(2)}%) |
| 持仓数 | ${report.portfolio.positions} 只 |

## 信号统计
- 今日生成: ${report.signals.generated} 个
- 已执行: ${report.signals.executed} 个
- 待执行: ${report.signals.pending} 个

**策略分布:** 网格 ${report.signals.byType.grid} | 动量 ${report.signals.byType.momentum} | RSI ${report.signals.byType.rsi}

## 交易记录
${report.trades.executed === 0 ? '今日无交易' : report.trades.details.map(t => `- ${t.direction === 'buy' ? '买入' : '卖出'} ${t.symbol} @ $${t.price}`).join('\n')}

## 风控状态
- 仓位: ${report.risk.totalPosition.toFixed(1)}%
- 今日交易: ${report.risk.dailyTrades} 次
${report.risk.warnings.length > 0 ? report.risk.warnings.map(w => `- ${w}`).join('\n') : '- 无异常'}

---
${report.summary}
`;
}
