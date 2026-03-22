/**
 * 收益曲线组件
 */
import { useEffect, useState } from 'react';
import * as echarts from 'echarts';
import { getEquityCurve, EquityCurveData } from '../api';

export function EquityCurveChart() {
  const [data, setData] = useState<EquityCurveData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const curveData = await getEquityCurve(30);
        setData(curveData);
      } catch (e) {
        console.error('加载收益曲线失败:', e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    if (!data || !data.snapshots.length) return;

    const chartDom = document.getElementById('equity-curve-chart');
    if (!chartDom) return;

    const myChart = echarts.init(chartDom);

    const dates = data.snapshots.map(s => s.date.split('T')[0]);
    const totalAssets = data.snapshots.map(s => s.totalAsset);
    const totalReturns = data.snapshots.map(s => s.totalReturnPct);

    const option: echarts.EChartsOption = {
      tooltip: {
        trigger: 'axis',
        formatter: (params: any) => {
          const idx = params[0].dataIndex;
          const snapshot = data.snapshots[idx];
          return `
            <div style="font-size: 12px;">
              <div><strong>${snapshot.date.split('T')[0]}</strong></div>
              <div>总资产: ¥${snapshot.totalAsset.toLocaleString()}</div>
              <div>累计收益: ${snapshot.totalReturn >= 0 ? '+' : ''}${snapshot.totalReturn.toLocaleString()} (${snapshot.totalReturnPct.toFixed(2)}%)</div>
              <div>当日收益: ${snapshot.dayReturn >= 0 ? '+' : ''}${snapshot.dayReturn.toFixed(2)}</div>
            </div>
          `;
        }
      },
      legend: {
        data: ['总资产', '累计收益%'],
        top: 0
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: '40px',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: dates,
        boundaryGap: false
      },
      yAxis: [
        {
          type: 'value',
          name: '总资产',
          position: 'left',
          axisLabel: { formatter: (value: number) => `¥${(value / 1000).toFixed(0)}k` }
        },
        {
          type: 'value',
          name: '收益%',
          position: 'right',
          axisLabel: { formatter: (value: number) => `${value.toFixed(1)}%` }
        }
      ],
      series: [
        {
          name: '总资产',
          type: 'line',
          data: totalAssets,
          smooth: true,
          lineStyle: { width: 2 },
          areaStyle: { opacity: 0.2 },
          itemStyle: { color: '#5470c6' }
        },
        {
          name: '累计收益%',
          type: 'line',
          yAxisIndex: 1,
          data: totalReturns,
          smooth: true,
          lineStyle: { width: 2 },
          itemStyle: { color: '#ee6666' }
        }
      ]
    };

    myChart.setOption(option);

    return () => {
      myChart.dispose();
    };
  }, [data]);

  if (loading) {
    return <div className="h-64 flex items-center justify-center text-gray-500">加载中...</div>;
  }

  if (!data || !data.snapshots.length) {
    return <div className="h-64 flex items-center justify-center text-gray-500">暂无数据</div>;
  }

  const { summary } = data;

  return (
    <div>
      {/* 统计卡片 */}
      <div className="grid grid-cols-4 gap-4 mb-4">
        <div className="bg-blue-50 p-3 rounded-lg">
          <div className="text-xs text-gray-500">累计收益</div>
          <div className={`text-lg font-bold ${summary.totalReturn >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {summary.totalReturn >= 0 ? '+' : ''}¥{summary.totalReturn.toLocaleString()}
          </div>
        </div>
        <div className="bg-blue-50 p-3 rounded-lg">
          <div className="text-xs text-gray-500">收益率</div>
          <div className={`text-lg font-bold ${summary.totalReturnPct >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {summary.totalReturnPct >= 0 ? '+' : ''}{summary.totalReturnPct.toFixed(2)}%
          </div>
        </div>
        <div className="bg-blue-50 p-3 rounded-lg">
          <div className="text-xs text-gray-500">最大回撤</div>
          <div className="text-lg font-bold text-red-600">
            -{summary.maxDrawdown.toFixed(2)}%
          </div>
        </div>
        <div className="bg-blue-50 p-3 rounded-lg">
          <div className="text-xs text-gray-500">夏普比率</div>
          <div className="text-lg font-bold text-blue-600">
            {summary.sharpeRatio.toFixed(2)}
          </div>
        </div>
      </div>
      {/* 图表 */}
      <div id="equity-curve-chart" className="h-64"></div>
    </div>
  );
}
