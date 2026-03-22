/**
 * @file Signals.tsx
 * @description 信号面板页面
 */
import { useState, useEffect, useCallback } from 'react';
import { getSignals, getSignalStats, generateSignals, executeSignal, cancelSignal, Signal, SignalStats } from './api';

export default function Signals() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [stats, setStats] = useState<SignalStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [strategyFilter, setStrategyFilter] = useState<string>('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [signalsData, statsData] = await Promise.all([
        getSignals({ status: statusFilter || undefined, strategy: strategyFilter || undefined }),
        getSignalStats().catch(() => null),
      ]);
      setSignals(signalsData);
      setStats(statsData);
    } catch (e) {
      console.error('加载信号失败:', e);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, strategyFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await generateSignals();
      loadData();
    } catch (e) {
      console.error('信号生成失败:', e);
    } finally {
      setGenerating(false);
    }
  };

  const handleExecute = async (id: string) => {
    try {
      await executeSignal(id);
      loadData();
    } catch (e) {
      console.error('执行失败:', e);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await cancelSignal(id);
      loadData();
    } catch (e) {
      console.error('取消失败:', e);
    }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800',
      executed: 'bg-green-100 text-green-800',
      cancelled: 'bg-gray-100 text-gray-600',
      expired: 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-600';
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: '待执行',
      executed: '已执行',
      cancelled: '已取消',
      expired: '已过期',
    };
    return labels[status] || status;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900">⚡ 交易信号</h2>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {generating ? '生成中...' : '生成信号'}
        </button>
      </div>

      {/* 统计卡片 */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="text-sm text-gray-500">待执行</div>
            <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="text-sm text-gray-500">今日买入</div>
            <div className="text-2xl font-bold text-green-600">{stats.todayBuy}</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="text-sm text-gray-500">今日卖出</div>
            <div className="text-2xl font-bold text-red-600">{stats.todaySell}</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="text-sm text-gray-500">已执行</div>
            <div className="text-2xl font-bold text-blue-600">{stats.executed}</div>
          </div>
        </div>
      )}

      {/* 筛选器 */}
      <div className="flex gap-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border rounded-lg"
        >
          <option value="">全部状态</option>
          <option value="pending">待执行</option>
          <option value="executed">已执行</option>
          <option value="cancelled">已取消</option>
        </select>
        <select
          value={strategyFilter}
          onChange={(e) => setStrategyFilter(e.target.value)}
          className="px-3 py-2 border rounded-lg"
        >
          <option value="">全部策略</option>
          <option value="grid">网格交易</option>
          <option value="momentum">动量突破</option>
          <option value="rsi">RSI</option>
        </select>
      </div>

      {/* 信号列表 */}
      <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">加载中...</div>
        ) : signals.length === 0 ? (
          <div className="p-8 text-center text-gray-500">暂无信号</div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr className="text-left text-sm text-gray-500">
                <th className="px-4 py-3">时间</th>
                <th className="px-4 py-3">标的</th>
                <th className="px-4 py-3">方向</th>
                <th className="px-4 py-3">价格</th>
                <th className="px-4 py-3">强度</th>
                <th className="px-4 py-3">原因</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-4 py-3">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {signals.map((signal) => (
                <tr key={signal.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {new Date(signal.createdAt).toLocaleString('zh-CN')}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-sm font-medium">
                      {signal.symbol}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`font-medium ${signal.direction === 'buy' ? 'text-green-600' : 'text-red-600'}`}>
                      {signal.direction === 'buy' ? '买入' : '卖出'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono">${parseFloat(signal.price).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            parseFloat(signal.strength) > 0.7
                              ? 'bg-green-500'
                              : parseFloat(signal.strength) > 0.4
                              ? 'bg-yellow-500'
                              : 'bg-red-500'
                          }`}
                          style={{ width: `${parseFloat(signal.strength) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm text-gray-600">
                        {(parseFloat(signal.strength) * 100).toFixed(0)}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate" title={signal.reason}>
                    {signal.reason}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(signal.status)}`}>
                      {getStatusLabel(signal.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {signal.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleExecute(signal.id)}
                          className="text-sm px-2 py-1 bg-green-100 text-green-700 rounded hover:bg-green-200"
                        >
                          执行
                        </button>
                        <button
                          onClick={() => handleCancel(signal.id)}
                          className="text-sm px-2 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200"
                        >
                          取消
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
