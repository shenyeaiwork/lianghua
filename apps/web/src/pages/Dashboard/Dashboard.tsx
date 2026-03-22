import { useEffect, useState } from 'react';
import { 
  getAccount, getPositions, getSignalStats, getRiskStatus, 
  Account, Position, SignalStats, RiskStatus 
} from '../../api';
import { EquityCurveChart } from '../../components/EquityCurveChart';
import { Link } from 'react-router-dom';

export function Dashboard() {
  const [account, setAccount] = useState<Account | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [signalStats, setSignalStats] = useState<SignalStats | null>(null);
  const [riskStatus, setRiskStatus] = useState<RiskStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [acc, pos, stats, risk] = await Promise.all([
          getAccount(),
          getPositions(),
          getSignalStats().catch(() => null),
          getRiskStatus().catch(() => null),
        ]);
        setAccount(acc);
        setPositions(pos);
        setSignalStats(stats);
        setRiskStatus(risk);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-red-500 p-4">错误: {error}</div>
    );
  }

  const totalAsset = account ? account.balance + account.marketValue : 0;
  const totalPnl = positions.reduce((sum, p) => sum + p.floatPnl, 0);
  const pnlPercent = totalAsset > 0 ? (totalPnl / (totalAsset - totalPnl)) * 100 : 0;
  const positionRatio = totalAsset > 0 ? (account?.marketValue || 0) / totalAsset * 100 : 0;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">📊 总览</h2>
      
      {/* Account Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="text-sm text-gray-500 mb-1">总资产 ({account?.currency || 'USD'})</div>
          <div className="text-2xl font-bold text-gray-900">
            ${totalAsset.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="text-sm text-gray-500 mb-1">持仓盈亏</div>
          <div className={`text-2xl font-bold ${totalPnl >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {totalPnl >= 0 ? '+' : ''}{totalPnl.toLocaleString('en-US', { minimumFractionDigits: 2 })} ({pnlPercent.toFixed(2)}%)
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="text-sm text-gray-500 mb-1">持仓市值</div>
          <div className="text-2xl font-bold text-gray-900">
            ${(account?.marketValue || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="text-sm text-gray-500 mb-1">可用资金</div>
          <div className="text-2xl font-bold text-gray-900">
            ${(account?.available || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* Signal & Risk Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Signal Stats */}
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">⚡ 信号统计</h3>
            <Link to="/signals" className="text-sm text-blue-600 hover:text-blue-800">
              查看全部 →
            </Link>
          </div>
          {signalStats ? (
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-3 bg-orange-50 rounded-lg">
                <div className="text-2xl font-bold text-orange-600">{signalStats.pending}</div>
                <div className="text-sm text-gray-500">待执行</div>
              </div>
              <div className="text-center p-3 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{signalStats.executed}</div>
                <div className="text-sm text-gray-500">已执行</div>
              </div>
              <div className="text-center p-3 bg-blue-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{signalStats.todayBuy + signalStats.todaySell}</div>
                <div className="text-sm text-gray-500">今日信号</div>
              </div>
            </div>
          ) : (
            <div className="text-gray-500 text-center py-4">暂无数据</div>
          )}
          {signalStats && (
            <div className="mt-4 pt-4 border-t">
              <div className="text-sm text-gray-500 mb-2">策略分布</div>
              <div className="flex gap-4 text-sm">
                <span className="px-2 py-1 bg-gray-100 rounded">网格 {signalStats.byStrategy.grid}</span>
                <span className="px-2 py-1 bg-gray-100 rounded">动量 {signalStats.byStrategy.momentum}</span>
                <span className="px-2 py-1 bg-gray-100 rounded">RSI {signalStats.byStrategy.rsi}</span>
              </div>
            </div>
          )}
        </div>

        {/* Risk Status */}
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold mb-4">🛡️ 风控状态</h3>
          {riskStatus ? (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">总仓位</span>
                <div className="flex items-center gap-2">
                  <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${positionRatio > 80 ? 'bg-red-500' : 'bg-green-500'}`}
                      style={{ width: `${Math.min(positionRatio, 100)}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">{positionRatio.toFixed(1)}%</span>
                </div>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">限制</span>
                <span className="text-gray-500">≤{(riskStatus.rules.maxTotalPosition * 100).toFixed(0)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">今日交易</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{riskStatus.dailyTrades}</span>
                  <span className="text-gray-500">/ {riskStatus.rules.maxDailyTrades}</span>
                </div>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">止损线</span>
                <span className="text-red-500">{(riskStatus.rules.singleStopLoss * 100).toFixed(0)}%</span>
              </div>
            </div>
          ) : (
            <div className="text-gray-500 text-center py-4">暂无数据</div>
          )}
        </div>
      </div>

      {/* 收益曲线 */}
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <h3 className="text-lg font-semibold mb-4">📈 收益曲线</h3>
        <EquityCurveChart />
      </div>

      {/* Holdings Summary */}
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">📋 持仓明细</h3>
          <Link to="/positions" className="text-sm text-blue-600 hover:text-blue-800">
            交易 →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-sm text-gray-500 border-b">
                <th className="pb-3">股票</th>
                <th className="pb-3">数量</th>
                <th className="pb-3">成本</th>
                <th className="pb-3">现价</th>
                <th className="pb-3">市值</th>
                <th className="pb-3">盈亏</th>
                <th className="pb-3">盈亏率</th>
              </tr>
            </thead>
            <tbody>
              {positions.map((p) => {
                const pnlRate = (p.floatPnl / (p.avgCost * p.quantity)) * 100;
                return (
                  <tr key={p.symbol} className="border-b last:border-0">
                    <td className="py-3">
                      <div className="font-medium">{p.symbol}</div>
                      <div className="text-sm text-gray-500">{p.name}</div>
                    </td>
                    <td className="py-3">{p.quantity}</td>
                    <td className="py-3">${p.avgCost.toFixed(2)}</td>
                    <td className="py-3">${p.currentPrice.toFixed(2)}</td>
                    <td className="py-3">${p.marketValue.toFixed(2)}</td>
                    <td className={`py-3 font-medium ${p.floatPnl >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {p.floatPnl >= 0 ? '+' : ''}{p.floatPnl.toFixed(2)}
                    </td>
                    <td className={`py-3 ${pnlRate >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {pnlRate >= 0 ? '+' : ''}{pnlRate.toFixed(2)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Agent Status */}
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <h3 className="text-lg font-semibold mb-4">🤖 Agent 运行状态</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center">
              <span className="text-2xl mr-3">📈</span>
              <div>
                <div className="font-medium">量化交易员</div>
                <div className="text-sm text-gray-500">信号生成 + 执行下单</div>
              </div>
            </div>
            <span className="px-3 py-1 text-sm rounded-full bg-green-100 text-green-700">
              运行中
            </span>
          </div>
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center">
              <span className="text-2xl mr-3">📝</span>
              <div>
                <div className="font-medium">策略优化师</div>
                <div className="text-sm text-gray-500">每日复盘 + 参数优化</div>
              </div>
            </div>
            <span className="px-3 py-1 text-sm rounded-full bg-gray-100 text-gray-600">
              空闲
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
