/**
 * @file Dashboard.tsx
 * @author Claude Code
 * @date 2026-03-21
 * @description 总览页面：资产概览、持仓明细、Agent状态、收益曲线
 */
import { getAccount, getPositions, Account, Position } from '../../api';

export function Dashboard() {
  const [account, setAccount] = useState<Account | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [acc, pos] = await Promise.all([
          getAccount(),
          getPositions(),
        ]);
        setAccount(acc);
        setPositions(pos);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    loadData();
    // 定时刷新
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

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">📊 总览</h2>
      
      {/* Stats Cards */}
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

      {/* Holdings Summary */}
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <h3 className="text-lg font-semibold mb-4">📋 持仓明细</h3>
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
              </tr>
            </thead>
            <tbody>
              {positions.map((p) => (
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
                </tr>
              ))}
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

      {/* Equity Curve Placeholder */}
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <h3 className="text-lg font-semibold mb-4">📈 收益曲线</h3>
        <div className="h-64 flex items-center justify-center text-gray-400">
          等待回测数据...
        </div>
      </div>
    </div>
  );
}
