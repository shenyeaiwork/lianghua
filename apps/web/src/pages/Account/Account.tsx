/**
 * @file Account.tsx
 * @author Claude Code
 * @date 2026-03-21
 * @description 账户页面：余额展示、账户绑定
 */
export function Account() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">💳 账户</h2>
      
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <div className="text-lg font-medium mb-4">账户信息</div>
        <div className="text-gray-500">暂无绑定账户</div>
        <button className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
          绑定 LongBridge 账户
        </button>
      </div>
    </div>
  );
}
