/**
 * @file SystemGate.tsx
 * @description 系统访问密码验证
 */
import { useState, useEffect } from 'react';

interface SystemGateProps {
  children: React.ReactNode;
}

export function SystemGate({ children }: SystemGateProps) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isFirstTime, setIsFirstTime] = useState(false);

  useEffect(() => {
    checkStatus();
  }, []);

  const checkStatus = async () => {
    try {
      const res = await fetch('/api/v1/admin/system-password/status');
      const data = await res.json();
      
      if (data.code === 0) {
        if (!data.data.hasPassword) {
          setIsFirstTime(true);
        } else {
          // 检查本地是否已验证
          const unlocked = sessionStorage.getItem('systemUnlocked');
          if (unlocked) {
            setIsUnlocked(true);
          }
        }
      }
    } catch (e) {
      console.error('检查密码状态失败', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('密码至少6位');
      return;
    }

    try {
      const res = await fetch('/api/v1/admin/system-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();

      if (data.code === 0) {
        sessionStorage.setItem('systemUnlocked', 'true');
        setIsUnlocked(true);
        if (isFirstTime) {
          setIsFirstTime(false);
        }
      } else {
        setError(data.message || '密码错误');
      }
    } catch (e) {
      setError('网络错误');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-white">加载中...</div>
      </div>
    );
  }

  if (isUnlocked) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800 flex items-center justify-center">
      <div className="bg-white rounded-lg shadow-2xl p-8 w-full max-w-md mx-4">
        <div className="text-center mb-8">
          <div className="text-4xl mb-4">🔒</div>
          <h1 className="text-2xl font-bold text-gray-800">梁花量化系统</h1>
          <p className="text-gray-500 mt-2">
            {isFirstTime ? '首次访问，请设置系统密码' : '请输入系统密码访问'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={isFirstTime ? '设置密码 (至少6位)' : '输入访问密码'}
              className="w-full px-4 py-3 border rounded-lg text-center text-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              autoFocus
            />
          </div>

          {error && (
            <div className="text-red-600 text-sm text-center">{error}</div>
          )}

          <button
            type="submit"
            className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-lg font-medium"
          >
            {isFirstTime ? '设置密码' : '进入系统'}
          </button>
        </form>

        <p className="text-xs text-gray-400 text-center mt-6">
          {isFirstTime 
            ? '设置后每次访问都需要输入此密码' 
            : '密码错误请联系管理员重置'}
        </p>
      </div>
    </div>
  );
}
