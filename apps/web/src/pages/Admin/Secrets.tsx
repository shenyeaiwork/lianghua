/**
 * @file Secrets.tsx
 * @description 密钥管理页面 - 长桥配置专用表单
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

interface Secret {
  id: string;
  key: string;
  description: string;
  updatedAt: string;
  hasValue: boolean;
}

export function Secrets() {
  const navigate = useNavigate();
  const [secrets, setSecrets] = useState<Secret[]>([]);
  const [loading, setLoading] = useState(true);
  const [decryptedValues] = useState<Record<string, string>>({});
  
  // 长桥配置表单
  const [longbridge, setLongbridge] = useState({
    appKey: '',
    appSecret: '',
    token: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    checkAuth();
    loadSecrets();
  }, []);

  const checkAuth = () => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
    }
  };

  const loadSecrets = async () => {
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch('/api/v1/secrets', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.code === 0) {
        setSecrets(data.data);
        // 填充已有值
        data.data.forEach((s: Secret) => {
          if (s.key === 'LONGBRIDGE_APP_KEY') setLongbridge(prev => ({ ...prev, appKey: '[已保存]' }));
          if (s.key === 'LONGBRIDGE_APP_SECRET') setLongbridge(prev => ({ ...prev, appSecret: '[已保存]' }));
          if (s.key === 'LONGBRIDGE_TOKEN') setLongbridge(prev => ({ ...prev, token: '[已保存]' }));
        });
      }
    } catch (e) {
      console.error('加载密钥失败', e);
    } finally {
      setLoading(false);
    }
  };

  const saveLongBridgeKeys = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('adminToken');
      
      if (longbridge.appKey && longbridge.appKey !== '[已保存]') {
        await fetch('/api/v1/secrets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ key: 'LONGBRIDGE_APP_KEY', value: longbridge.appKey, description: '长桥 App Key' }),
        });
      }
      if (longbridge.appSecret && longbridge.appSecret !== '[已保存]') {
        await fetch('/api/v1/secrets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ key: 'LONGBRIDGE_APP_SECRET', value: longbridge.appSecret, description: '长桥 App Secret' }),
        });
      }
      if (longbridge.token && longbridge.token !== '[已保存]') {
        await fetch('/api/v1/secrets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ key: 'LONGBRIDGE_TOKEN', value: longbridge.token, description: '长桥 Access Token' }),
        });
      }
      
      alert('长桥配置已保存！');
      loadSecrets();
    } catch (e) {
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (key: string) => {
    if (!confirm(`确定删除 "${key}" 吗？`)) return;
    try {
      const token = localStorage.getItem('adminToken');
      await fetch(`/api/v1/secrets/${key}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      loadSecrets();
    } catch (e) {
      alert('删除失败');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('isFirstLogin');
    navigate('/admin/login');
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-500">加载中...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-xl font-bold text-gray-800">🔐 密钥管理</h1>
          <button
            onClick={handleLogout}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            退出
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* 长桥配置 - 专用表单 */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-gray-800">🌉 长桥 API 配置</h2>
              <p className="text-sm text-gray-500 mt-1">填写你的 LongBridge API 密钥，用于实盘交易</p>
            </div>
            <span className="px-2 py-1 text-xs bg-green-100 text-green-800 rounded">已加密存储</span>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                App Key
              </label>
              <input
                type="text"
                value={longbridge.appKey}
                onChange={e => setLongbridge({ ...longbridge, appKey: e.target.value })}
                placeholder="输入 LONGBRIDGE_APP_KEY"
                className="w-full px-3 py-2 border rounded-lg font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                App Secret
              </label>
              <input
                type="password"
                value={longbridge.appSecret}
                onChange={e => setLongbridge({ ...longbridge, appSecret: e.target.value })}
                placeholder="输入 LONGBRIDGE_APP_SECRET"
                className="w-full px-3 py-2 border rounded-lg font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Access Token
              </label>
              <textarea
                value={longbridge.token}
                onChange={e => setLongbridge({ ...longbridge, token: e.target.value })}
                placeholder="输入 LONGBRIDGE_TOKEN"
                rows={3}
                className="w-full px-3 py-2 border rounded-lg font-mono text-sm resize-y"
              />
            </div>

            <div className="pt-2">
              <button
                onClick={saveLongBridgeKeys}
                disabled={saving}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? '保存中...' : '保存长桥配置'}
              </button>
            </div>
          </div>
        </div>

        {/* 其他密钥 */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-4">其他密钥</h2>
          
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr className="text-left text-sm text-gray-500">
                <th className="px-4 py-2">密钥名称</th>
                <th className="px-4 py-2">描述</th>
                <th className="px-4 py-2">更新时间</th>
                <th className="px-4 py-2">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {secrets.filter(s => !['LONGBRIDGE_APP_KEY', 'LONGBRIDGE_APP_SECRET', 'LONGBRIDGE_TOKEN'].includes(s.key)).length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-gray-500">
                    暂无其他密钥
                  </td>
                </tr>
              ) : (
                secrets
                  .filter(s => !['LONGBRIDGE_APP_KEY', 'LONGBRIDGE_APP_SECRET', 'LONGBRIDGE_TOKEN'].includes(s.key))
                  .map(secret => (
                    <tr key={secret.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{secret.key}</div>
                        {decryptedValues[secret.key] && (
                          <div className="text-sm text-green-600 font-mono">
                            {decryptedValues[secret.key]}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500">{secret.description || '-'}</td>
                      <td className="px-4 py-3 text-gray-500 text-sm">
                        {new Date(secret.updatedAt).toLocaleString('zh-CN')}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleDelete(secret.key)}
                          className="text-red-600 hover:text-red-800 text-sm"
                        >
                          删除
                        </button>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>

        {/* 添加其他密钥 */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-4">添加自定义密钥</h2>
          <CustomKeyForm onSaved={loadSecrets} />
        </div>
      </div>
    </div>
  );
}

// 自定义密钥表单组件
function CustomKeyForm({ onSaved }: { onSaved: () => void }) {
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [desc, setDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key || !value) return;
    
    setSaving(true);
    try {
      const token = localStorage.getItem('adminToken');
      await fetch('/api/v1/secrets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ key, value, description: desc }),
      });
      setKey('');
      setValue('');
      setDesc('');
      onSaved();
    } catch (e) {
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-4 items-end">
      <div className="flex-1">
        <label className="block text-xs text-gray-500 mb-1">Key</label>
        <input
          type="text"
          value={key}
          onChange={e => setKey(e.target.value)}
          placeholder="如 ALPHA_VANTAGE_KEY"
          className="w-full px-3 py-2 border rounded-lg text-sm font-mono"
          required
        />
      </div>
      <div className="flex-1">
        <label className="block text-xs text-gray-500 mb-1">Value</label>
        <input
          type="password"
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder="密钥值"
          className="w-full px-3 py-2 border rounded-lg text-sm"
          required
        />
      </div>
      <div className="flex-1">
        <label className="block text-xs text-gray-500 mb-1">描述</label>
        <input
          type="text"
          value={desc}
          onChange={e => setDesc(e.target.value)}
          placeholder="描述"
          className="w-full px-3 py-2 border rounded-lg text-sm"
        />
      </div>
      <button
        type="submit"
        disabled={saving}
        className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 disabled:opacity-50"
      >
        {saving ? '...' : '添加'}
      </button>
    </form>
  );
}
