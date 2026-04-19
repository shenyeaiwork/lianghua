/**
 * @file Positions.tsx
 * @description 持仓与交易页面
 */
export function Positions() {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-900">📈 持仓</h2>
      
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <div className="text-base font-medium mb-3">持仓列表</div>
        <div className="text-gray-500 text-sm text-center py-8">暂无持仓</div>
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <div className="text-base font-medium mb-3">交易历史</div>
        <div className="text-gray-500 text-sm text-center py-8">暂无交易记录</div>
      </div>
    </div>
  );
}
