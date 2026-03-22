/**
 * @file Login.tsx
 * @description 管理员登录页
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export function Login() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isFirstLogin, setIsFirstLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // 检查是否首次登录
  useState(() => {
    fetch('/api/v1/admin/check')
      .then(r => r.json())
      .then(d => {
        if (d.code === 0) setIsFirstLogin(!d.data.hasPassword);
      });
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (isFirstLogin && password !== confirmPassword) {
      setError('两次密码不一致');
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError('密码至少6位');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/v1/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();

      if (data.code !== 0) {
        setError(data.message || '登录失败');
        setLoading(false);
        return;
      }

      // 保存 token
      localStorage.setItem('adminToken', data.data.token);
      localStorage.setItem('isFirstLogin', String(data.data.isFirstLogin));
      
      // 跳转到密钥管理页
      navigate('/admin/secrets');
    } catch (e: any) {
      setError('网络错误');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <div className="bg-white p-8 rounded-lg shadow-md w-96">
        <h1 className="text-2xl font-bold text-gray-800 mb-6 text-center">
          🔐 梁花密钥管理
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {isFirstLogin ? '设置管理员密码' : '输入管理员密码'}
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="至少6位"
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              autoFocus
            />
          </div>

          {isFirstLogin && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                确认密码
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="再次输入密码"
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="text-red-600 text-sm">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? '处理中...' : isFirstLogin ? '设置密码' : '登录'}
          </button>
        </form>

        <div className="mt-4 text-xs text-gray-500 text-center">
          {isFirstLogin ? '首次设置密码后将自动登录' : '密钥管理需要管理员权限'}
        </div>
      </div>
    </div>
  );
}
