/**
 * @file Secrets.tsx
 * @description 密钥管理页面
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

const PRESET_KEYS = [
  { key: 'LONGBRIDGE_APP_KEY', name: '长桥 App Key', desc: 'LongBridge API App Key' },
  { key: 'LONGBRIDGE_APP_SECRET', name: '长桥 App Secret', desc: 'LongBridge API App Secret' },
  { key: 'LONGBRIDGE_TOKEN', name: '长桥 Access Token', desc: 'LongBridge Access Token' },
  { key: 'ALPHA_VANTAGE_KEY', name: 'Alpha Vantage Key', desc: 'Alpha Vantage API Key' },
  { key: 'CUSTOM_KEY', name: '自定义密钥', desc: '自定义 API 密钥' },
];

export function Secrets() {
  const navigate = useNavigate();
  const [secrets, setSecrets] = useState<Secret[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ key: '', value: '', description: '' });
  const [decryptedValues, setDecryptedValues] = useState<Record<string, string>>({});
  const [password, setPassword] = useState('');
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [pendingDecryptKey, setPendingDecryptKey] = useState('');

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
      } else if (res.status === 401) {
        navigate('/admin/login');
      }
    } catch (e) {
      console.error('加载密钥失败', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.key || !formData.value) return;

    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch('/api/v1/secrets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.code === 0) {
        setShowForm(false);
        setFormData({ key: '', value: '', description: '' });
        loadSecrets();
      } else {
        alert(data.message);
      }
    } catch (e) {
      alert('保存失败');
    }
  };

  const handleDelete = async (key: string) => {
    if (!confirm(`确定删除密钥 "${key}" 吗？`)) return;
    
    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch(`/api/v1/secrets/${key}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.code === 0) {
        loadSecrets();
      } else {
        alert(data.message);
      }
    } catch (e) {
      alert('删除失败');
    }
  };

  const handleDecrypt = async (key: string) => {
    if (!password) {
      setPendingDecryptKey(key);
      setShowPasswordModal(true);
      return;
    }

    try {
      const token = localStorage.getItem('adminToken');
      const res = await fetch('/api/v1/secrets/decrypt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ key, password }),
      });
      const data = await res.json();
      if (data.code === 0) {
        setDecryptedValues({ ...decryptedValues, [key]: data.data.value });
        setShowPasswordModal(false);
        setPassword('');
      } else {
        alert(data.message);
      }
    } catch (e) {
      alert('解密失败');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('isFirstLogin');
    navigate('/admin/login');
  };

  const selectPreset = (preset: typeof PRESET_KEYS[0]) => {
    setFormData({ ...formData, key: preset.key, description: preset.desc });
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-500">加载中...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-xl font-bold text-gray-800">🔐 密钥管理</h1>
          <div className="flex gap-4">
            <button
              onClick={() => setShowForm(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              + 添加密钥
            </button>
            <button
              onClick={handleLogout}
              className="px-4 py-2 text-gray-600 hover:text-gray-800"
            >
              退出
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* 密钥列表 */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr className="text-left text-sm text-gray-500">
                <th className="px-6 py-3">密钥名称</th>
                <th className="px-6 py-3">描述</th>
                <th className="px-6 py-3">更新时间</th>
                <th className="px-6 py-3">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {secrets.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                    暂无密钥，点击上方「添加密钥」开始
                  </td>
                </tr>
              ) : (
                secrets.map(secret => (
                  <tr key={secret.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{secret.key}</div>
                      {decryptedValues[secret.key] && (
                        <div className="text-sm text-green-600 mt-1">
                          值: <code className="bg-gray-100 px-1 rounded">{decryptedValues[secret.key]}</code>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-500">{secret.description || '-'}</td>
                    <td className="px-6 py-4 text-gray-500 text-sm">
                      {new Date(secret.updatedAt).toLocaleString('zh-CN')}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleDecrypt(secret.key)}
                          className="text-blue-600 hover:text-blue-800 text-sm"
                        >
                          {decryptedValues[secret.key] ? '已解密' : '查看'}
                        </button>
                        <button
                          onClick={() => handleDelete(secret.key)}
                          className="text-red-600 hover:text-red-800 text-sm"
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 预设密钥快捷添加 */}
        <div className="mt-6 bg-white rounded-lg shadow-sm p-4">
          <h3 className="text-sm font-medium text-gray-700 mb-3">快捷添加</h3>
          <div className="flex flex-wrap gap-2">
            {PRESET_KEYS.map(preset => (
              <button
                key={preset.key}
                onClick={() => selectPreset(preset)}
                className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded-full"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 添加密钥弹窗 */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <h2 className="text-lg font-bold text-gray-800 mb-4">添加/编辑密钥</h2>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">密钥 Key</label>
                <input
                  type="text"
                  value={formData.key}
                  onChange={e => setFormData({ ...formData, key: e.target.value })}
                  placeholder="如 LONGBRIDGE_APP_KEY"
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">密钥 Value</label>
                <input
                  type="password"
                  value={formData.value}
                  onChange={e => setFormData({ ...formData, value: e.target.value })}
                  placeholder="输入密钥值"
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  placeholder="密钥描述"
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 解密密码弹窗 */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-80">
            <h2 className="text-lg font-bold text-gray-800 mb-4">输入解密密码</h2>
            <p className="text-sm text-gray-500 mb-4">
              请输入管理员密码以解密 "{pendingDecryptKey}"
            </p>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="管理员密码"
              className="w-full px-3 py-2 border rounded-lg mb-4"
              autoFocus
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => { setShowPasswordModal(false); setPassword(''); }}
                className="px-4 py-2 text-gray-600"
              >
                取消
              </button>
              <button
                onClick={() => handleDecrypt(pendingDecryptKey)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg"
              >
                解密
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
