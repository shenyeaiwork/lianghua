/**
 * @file Positions.tsx
 * @author Claude Code
 * @date 2026-03-21
 * @description 持仓与交易页面：持仓列表、交易历史
 */
export function Positions() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">📈 持仓与交易</h2>
      
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <div className="text-lg font-medium mb-4">持仓列表</div>
        <div className="text-gray-500">暂无持仓</div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <div className="text-lg font-medium mb-4">交易历史</div>
        <div className="text-gray-500">暂无交易记录</div>
      </div>
    </div>
  );
}
