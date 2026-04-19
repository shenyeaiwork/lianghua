/**
 * @file Account.tsx
 * @description 账户页面：余额展示
 */
export function Account() {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-900">💳 账户</h2>
      
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <div className="text-base font-medium mb-3">账户信息</div>
        <div className="text-gray-500 text-sm">暂无绑定账户</div>
        <button className="mt-3 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 w-full sm:w-auto">
          绑定账户
        </button>
      </div>
    </div>
  );
}
