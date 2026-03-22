/**
 * @file App.tsx
 * @author Claude Code
 * @date 2026-03-21
 * @description 路由配置与页面组织
 */
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { Dashboard } from './pages/Dashboard/Dashboard';
import { Account } from './pages/Account/Account';
import { Positions } from './pages/Positions/Positions';
import { Strategy } from './pages/Strategy/Strategy';
import { AgentWorkbench } from './pages/AgentWorkbench/AgentWorkbench';
import Signals from './pages/Signals/Signals';
import { Login } from './pages/Admin/Login';
import { Secrets } from './pages/Admin/Secrets';
import { SystemGate } from './pages/SystemGate';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* 管理员路由 - 不使用 Layout */}
        <Route path="/admin/login" element={<Login />} />
        <Route path="/admin/secrets" element={<Secrets />} />
        
        {/* 主应用路由 - 需要系统密码 */}
        <Route path="/" element={
          <SystemGate>
            <Layout />
          </SystemGate>
        }>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="account" element={<Account />} />
          <Route path="positions" element={<Positions />} />
          <Route path="strategy" element={<Strategy />} />
          <Route path="signals" element={<Signals />} />
          <Route path="agent" element={<AgentWorkbench />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
