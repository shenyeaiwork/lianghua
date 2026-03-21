/**
 * @file AgentWorkbench.tsx
 * @author Claude Code
 * @date 2026-03-21
 * @description Agent 工作台：两个Agent工位、状态、日志
 */
export function AgentWorkbench() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">🤖 Agent 工作台</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Trader Agent */}
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center mb-4">
            <span className="text-3xl mr-3">📈</span>
            <div>
              <h3 className="text-lg font-semibold">量化交易员</h3>
              <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-600">
                空闲
              </span>
            </div>
          </div>
          <div className="text-sm text-gray-500 mb-4">
            市场研究 + 策略制定 + 信号生成 + 执行下单
          </div>
          <div className="border-t pt-4">
            <div className="text-sm font-medium mb-2">当前任务</div>
            <div className="text-gray-400">无任务</div>
          </div>
        </div>

        {/* Optimizer Agent */}
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center mb-4">
            <span className="text-3xl mr-3">📝</span>
            <div>
              <h3 className="text-lg font-semibold">策略优化师</h3>
              <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-600">
                空闲
              </span>
            </div>
          </div>
          <div className="text-sm text-gray-500 mb-4">
            每日复盘 + 策略优化 + 参数调整
          </div>
          <div className="border-t pt-4">
            <div className="text-sm font-medium mb-2">当前任务</div>
            <div className="text-gray-400">无任务</div>
          </div>
        </div>
      </div>
    </div>
  );
}
