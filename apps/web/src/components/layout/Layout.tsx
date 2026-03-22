/**
 * @file Layout.tsx
 * @author Claude Code
 * @date 2026-03-21
 * @description 页面布局组件：侧边导航 + 内容区
 */
import { NavLink, Outlet } from 'react-router-dom';

const navItems = [
  { path: '/dashboard', label: '📊 总览', icon: '📊' },
  { path: '/account', label: '💳 账户', icon: '💳' },
  { path: '/positions', label: '📈 持仓交易', icon: '📈' },
  { path: '/signals', label: '⚡ 信号', icon: '⚡' },
  { path: '/strategy', label: '📋 策略管理', icon: '📋' },
  { path: '/agent', label: '🤖 Agent工作台', icon: '🤖' },
  { path: '/admin/secrets', label: '🔐 密钥管理', icon: '🔐' },
];

export function Layout() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold text-gray-900">
                🌸 梁花量化交易系统
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                {new Date().toLocaleDateString('zh-CN')}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex gap-6">
          {/* Sidebar */}
          <nav className="w-48 flex-shrink-0">
            <ul className="space-y-1">
              {navItems.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    className={({ isActive }) =>
                      `flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors ${
                        isActive
                          ? 'bg-primary-100 text-primary-700'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`
                    }
                  >
                    <span className="mr-3">{item.icon}</span>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Main Content */}
          <main className="flex-1">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
