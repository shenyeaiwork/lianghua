/**
 * @file Strategy.tsx
 * @author Claude Code
 * @date 2026-03-21
 * @description 策略与执行页面：交易信号、回测结果
 */
export function Strategy() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">⚡ 策略与执行</h2>
      
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <div className="text-lg font-medium mb-4">交易信号</div>
        <div className="text-gray-500">暂无信号</div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <div className="text-lg font-medium mb-4">回测结果</div>
        <div className="text-gray-500">暂无回测</div>
      </div>
    </div>
  );
}
