import { useEffect, useState } from 'react';
import { getAccount, getPositions, getSignalStats, getRiskStatus } from '../../api';
import { EquityCurveChart } from '../../components/EquityCurveChart';
import { Link } from 'react-router-dom';

export function Dashboard() {
  const [account, setAccount] = useState<any>(null);
  const [positions, setPositions] = useState<any[]>([]);
  const [signalStats, setSignalStats] = useState<any>(null);
  const [riskStatus, setRiskStatus] = useState<any>(null);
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
      <div className="flex items-center justify-center h-48">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  if (error) {
    return <div className="text-red-500 p-4">错误: {error}</div>;
  }

  const totalAsset = account ? account.balance + account.marketValue : 0;
  const totalPnl = positions.reduce((sum: number, p: any) => sum + p.floatPnl, 0);
  const positionRatio = totalAsset > 0 ? (account?.marketValue || 0) / totalAsset * 100 : 0;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-900">📊 总览</h2>
      
      {/* Account Stats - 移动端2列网格 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="text-xs text-gray-500 mb-1">总资产</div>
          <div className="text-lg lg:text-2xl font-bold text-gray-900">
            ${totalAsset.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="text-xs text-gray-500 mb-1">持仓盈亏</div>
          <div className={`text-lg lg:text-2xl font-bold ${totalPnl >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {totalPnl >= 0 ? '+' : ''}{totalPnl.toFixed(2)}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="text-xs text-gray-500 mb-1">持仓市值</div>
          <div className="text-lg lg:text-2xl font-bold text-gray-900">
            ${(account?.marketValue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="text-xs text-gray-500 mb-1">可用资金</div>
          <div className="text-lg lg:text-2xl font-bold text-gray-900">
            ${(account?.available || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* Signal & Risk Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Signal Stats */}
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold">⚡ 信号统计</h3>
            <Link to="/signals" className="text-xs text-blue-600">查看全部 →</Link>
          </div>
          {signalStats ? (
            <div className="grid grid-cols-3 gap-2">
              <div className="text-center p-2 bg-orange-50 rounded-lg">
                <div className="text-xl font-bold text-orange-600">{signalStats.pending}</div>
                <div className="text-xs text-gray-500">待执行</div>
              </div>
              <div className="text-center p-2 bg-green-50 rounded-lg">
                <div className="text-xl font-bold text-green-600">{signalStats.executed}</div>
                <div className="text-xs text-gray-500">已执行</div>
              </div>
              <div className="text-center p-2 bg-blue-50 rounded-lg">
                <div className="text-xl font-bold text-blue-600">{signalStats.todayBuy + signalStats.todaySell}</div>
                <div className="text-xs text-gray-500">今日信号</div>
              </div>
            </div>
          ) : (
            <div className="text-gray-500 text-sm text-center py-4">暂无数据</div>
          )}
        </div>

        {/* Risk Status */}
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <h3 className="text-base font-semibold mb-3">🛡️ 风控</h3>
          {riskStatus ? (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">仓位</span>
                <span className="text-sm font-medium">{positionRatio.toFixed(1)}%</span>
              </div>
              <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full ${positionRatio > 80 ? 'bg-red-500' : 'bg-green-500'}`}
                  style={{ width: `${Math.min(positionRatio, 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="text-gray-500 text-sm text-center py-4">暂无数据</div>
          )}
        </div>
      </div>

      {/* 收益曲线 */}
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <h3 className="text-base font-semibold mb-3">📈 收益曲线</h3>
        <EquityCurveChart />
      </div>

      {/* Holdings Summary - 移动端卡片式 */}
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold">📋 持仓明细</h3>
          <Link to="/positions" className="text-xs text-blue-600">交易 →</Link>
        </div>
        {positions.length > 0 ? (
          <div className="space-y-3">
            {positions.map((p: any) => {
              const pnlRate = (p.floatPnl / (p.avgCost * p.quantity)) * 100;
              return (
                <div key={p.symbol} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <div>
                    <div className="font-medium">{p.symbol}</div>
                    <div className="text-xs text-gray-500">{p.quantity}股</div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium">${p.marketValue.toFixed(2)}</div>
                    <div className={`text-xs ${p.floatPnl >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {p.floatPnl >= 0 ? '+' : ''}{p.floatPnl.toFixed(2)} ({pnlRate.toFixed(1)}%)
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-gray-500 text-sm text-center py-6">暂无持仓</div>
        )}
      </div>

      {/* Agent Status */}
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <h3 className="text-base font-semibold mb-3">🤖 Agent</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center">
              <span className="text-xl mr-2">📈</span>
              <div className="text-sm">
                <div className="font-medium">量化交易员</div>
              </div>
            </div>
            <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-700">运行中</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center">
              <span className="text-xl mr-2">📝</span>
              <div className="text-sm">
                <div className="font-medium">策略优化师</div>
              </div>
            </div>
            <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-600">空闲</span>
          </div>
        </div>
      </div>
    </div>
  );
}
