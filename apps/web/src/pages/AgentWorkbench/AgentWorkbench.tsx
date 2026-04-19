/**
 * @file AgentWorkbench.tsx
 * @description Agent 工作台：Agent状态、日志、任务触发
 */
import { useState, useEffect, useCallback } from 'react';

interface Agent {
  id: string;
  name: string;
  role: string;
  status: 'idle' | 'running' | 'error';
  currentTask: string | null;
  lastRun: string | null;
  completedTasks: number;
}

interface Log {
  timestamp: string;
  agent: string;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
}

interface Task {
  id: string;
  name: string;
  description: string;
  agent: string;
}

const LEVEL_COLORS = {
  info: 'text-blue-600 bg-blue-50',
  warn: 'text-yellow-600 bg-yellow-50',
  error: 'text-red-600 bg-red-50',
  success: 'text-green-600 bg-green-50',
};

const STATUS_COLORS = {
  idle: 'bg-gray-100 text-gray-600',
  running: 'bg-yellow-100 text-yellow-700',
  error: 'bg-red-100 text-red-700',
};

export function AgentWorkbench() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [statusRes, logsRes, tasksRes] = await Promise.all([
        fetch('/api/v1/agent/status').then(r => r.json()),
        fetch('/api/v1/agent/logs?limit=20').then(r => r.json()),
        fetch('/api/v1/agent/tasks').then(r => r.json()),
      ]);
      
      if (statusRes.code === 0) setAgents(statusRes.data);
      if (logsRes.code === 0) setLogs(logsRes.data);
      if (tasksRes.code === 0) setTasks(tasksRes.data);
    } catch (e) {
      console.error('加载失败:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, [loadData]);

  const handleRunTask = async (agentId: string, task: string) => {
    setRunning(task);
    try {
      await fetch('/api/v1/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId, task }),
      });
      loadData();
    } catch (e) {
      console.error('执行失败:', e);
    } finally {
      setTimeout(() => setRunning(null), 3000);
    }
  };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return <div className="p-6 text-gray-500">加载中...</div>;
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-900">🤖 Agent 工作台</h2>

      {/* Agent 状态卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {agents.map(agent => (
          <div key={agent.id} className="bg-white p-4 rounded-lg shadow-sm border">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center">
                <span className="text-2xl mr-3">{agent.id === 'quant-trader' ? '📈' : '📝'}</span>
                <div>
                  <h3 className="font-semibold text-gray-900">{agent.name}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[agent.status]}`}>
                    {agent.status === 'idle' ? '空闲' : agent.status === 'running' ? '运行中' : '错误'}
                  </span>
                </div>
              </div>
              <div className="text-right text-sm">
                <div className="text-gray-500">完成任务</div>
                <div className="font-bold text-gray-900">{agent.completedTasks}</div>
              </div>
            </div>
            
            <div className="text-sm text-gray-500 mb-3">{agent.role}</div>
            
            {agent.currentTask && (
              <div className="text-sm p-2 bg-yellow-50 rounded text-yellow-700">
                当前任务: {agent.currentTask}
              </div>
            )}
            
            {agent.lastRun && (
              <div className="text-xs text-gray-400 mt-2">
                上次运行: {formatTime(agent.lastRun)}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 快速任务 */}
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <h3 className="font-semibold text-gray-900 mb-3">⚡ 快速任务</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {tasks.map(task => {
            const agent = agents.find(a => a.id === task.agent);
            return (
              <button
                key={task.id}
                onClick={() => agent && handleRunTask(agent.id, task.name)}
                disabled={running !== null || agent?.status === 'running'}
                className="p-3 text-left bg-gray-50 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <div className="font-medium text-sm text-gray-900">{task.name}</div>
                <div className="text-xs text-gray-500 truncate">{task.description}</div>
                <div className="text-xs text-blue-600 mt-1">{agent?.name}</div>
              </button>
            );
          })}
        </div>
        {running && (
          <div className="mt-3 text-sm text-yellow-600">
            执行中: {running}...
          </div>
        )}
      </div>

      {/* 日志 */}
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <h3 className="font-semibold text-gray-900 mb-3">📋 运行日志</h3>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {logs.length === 0 ? (
            <div className="text-gray-400 text-sm text-center py-4">暂无日志</div>
          ) : (
            logs.slice().reverse().map((log, i) => (
              <div key={i} className={`text-sm p-2 rounded ${LEVEL_COLORS[log.level]}`}>
                <div className="flex items-center gap-2">
                  <span className="text-gray-400">{formatTime(log.timestamp)}</span>
                  <span className="font-medium">{log.agent}</span>
                  <span className="text-gray-500">{log.message}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
