/**
 * @file Strategy.tsx
 * @description 策略表现统计页面
 */
import { useState, useEffect } from 'react';
import * as echarts from 'echarts';

interface StrategyPerf {
  strategyId: string;
  strategyName: string;
  signalCount: number;
  executedCount: number;
  winCount: number;
  winRate: number;
  totalReturn: number;
  avgReturn: number;
}

interface Summary {
  totalSignals: number;
  executedSignals: number;
  pendingSignals: number;
  winRate: number;
  avgReturn: number;
  totalReturn: number;
}

const STRATEGY_COLORS: Record<string, string> = {
  grid: '#3B82F6',
  momentum: '#10B981',
  rsi: '#F59E0B',
};

export function Strategy() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [strategies, setStrategies] = useState<StrategyPerf[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/v1/strategies/performance')
      .then(r => r.json())
      .then(d => {
        if (d.code === 0) {
          setSummary(d.data.summary);
          setStrategies(d.data.byStrategy);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // 渲染图表
  useEffect(() => {
    if (strategies.length === 0) return;
    const chart = echarts.init(document.getElementById('strategy-chart') as HTMLDivElement);
    const option: echarts.EChartsOption = {
      tooltip: { trigger: 'axis' },
      legend: { data: ['胜率', '平均收益'] },
      xAxis: { type: 'category', data: strategies.map(s => s.strategyName) },
      yAxis: [
        { type: 'value', name: '胜率', max: 1, axisLabel: { formatter: (v: number) => `${(v * 100).toFixed(0)}%` } },
        { type: 'value', name: '平均收益', axisLabel: { formatter: (v: number) => `$${v.toFixed(2)}` } },
      ],
      series: [
        { name: '胜率', type: 'bar', data: strategies.map(s => ({ value: s.winRate, itemStyle: { color: STRATEGY_COLORS[s.strategyId] || '#6366F1' } })) },
        { name: '平均收益', type: 'bar', yAxisIndex: 1, data: strategies.map(s => ({ value: s.avgReturn, itemStyle: { color: '#10B981' } })) },
      ],
    };
    chart.setOption(option);
    return () => { chart.dispose(); };
  }, [strategies]);

  if (loading) {
    return <div className="p-6 text-gray-500">加载中...</div>;
  }

  return (
    <div className="space-y-6 p-6">
      <h2 className="text-2xl font-bold text-gray-900">📊 策略表现统计</h2>

      {/* 概览卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="text-sm text-gray-500">总信号数</div>
          <div className="text-2xl font-bold text-gray-900">{summary?.totalSignals || 0}</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="text-sm text-gray-500">已执行</div>
          <div className="text-2xl font-bold text-green-600">{summary?.executedSignals || 0}</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="text-sm text-gray-500">胜率</div>
          <div className="text-2xl font-bold text-blue-600">{summary ? `${(summary.winRate * 100).toFixed(1)}%` : '-'}</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="text-sm text-gray-500">总收益</div>
          <div className={`text-2xl font-bold ${(summary?.totalReturn || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            ${summary?.totalReturn?.toFixed(2) || '0.00'}
          </div>
        </div>
      </div>

      {/* 图表 */}
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <div id="strategy-chart" style={{ height: 300 }} />
      </div>

      {/* 策略列表 */}
      <div className="grid md:grid-cols-3 gap-4">
        {strategies.map(s => (
          <div key={s.strategyId} className="bg-white p-4 rounded-lg shadow-sm border-l-4" style={{ borderLeftColor: STRATEGY_COLORS[s.strategyId] || '#6366F1' }}>
            <div className="font-medium text-gray-900 mb-3">{s.strategyName}</div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">信号数</span>
                <span className="font-medium">{s.signalCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">已执行</span>
                <span className="font-medium">{s.executedCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">胜率</span>
                <span className="font-medium text-green-600">{(s.winRate * 100).toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">总收益</span>
                <span className={`font-medium ${s.totalReturn >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  ${s.totalReturn.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
