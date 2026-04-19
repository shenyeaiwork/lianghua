# LongBridge 接口配置文档

> 更新时间: 2026-04-19 | 维护人: 大冬瓜 🍈

---

## 一、核心结论（必读）

**LongBridge 有两套接口：**
1. **CLI 工具** (`/usr/local/bin/longbridge`) — 用 Device Authorization Flow 认证，用 gRPC 协议，**独立工作**
2. **Python SDK** (`pip install longbridge`) — 用 OAuth Client Credentials，用 REST/gRPC，**需要特殊配置**

**CLI 和 Python SDK 的 token 不互通！**
- CLI 存储在 `~/.longbridge/openapi/tokens/<client_id>`
- Python SDK 需要用同样的 credentials 从 `/v1/oauth2/token` 获取新 token
- CLI 的 token 无法直接给 Python SDK 用

**Python SDK 的 API Base URL 问题：**
- Python SDK 默认: `https://openapi.longbridgeapp.com` (REST API)
- CLI 用的是: `https://openapi.longbridge.cn` (gRPC 协议)
- REST API 对 `/v1/quote` 等路径返回 404，Python SDK 实际走的是 gRPC

---

## 二、认证方式

### 方式 A: CLI 认证（推荐）

```bash
# 1. 安装 CLI
# https://open.longbridgeapp.com/docs/install

# 2. 认证（Device Authorization Flow）
longbridge auth login

# 3. 查看认证状态
longbridge auth status --format json

# 4. Token 文件位置
~/.longbridge/openapi/tokens/<client_id>

# 5. CLI 常用命令
longbridge quote AAPL.US --format json           # 实时行情
longbridge kline AAPL.US --period day --count 30 # K线
longbridge positions --format json                # 持仓
longbridge assets --format json                  # 账户
longbridge check                                 # 检查连通性
```

### 方式 B: Python SDK（需额外配置）

```python
# 注意：Python SDK 默认用 REST API，会 401004
# 正确做法：通过 OAuth2 client_credentials 获取 token

import requests

resp = requests.post(
    'https://openapi.longbridge.cn/v1/oauth2/token',  # 注意是 .cn
    data={
        'grant_type': 'client_credentials',
        'app_key': '你的app_key',
        'app_secret': '你的app_secret',
    }
)
token = resp.json()['access_token']

# 然后用 token 创建 QuoteContext
from longbridge.openapi import QuoteContext, Config
config = Config(app_key, app_secret, token, http_url='https://openapi.longbridge.cn')
ctx = QuoteContext(config)
```

---

## 三、本系统配置（lb_simple.py）

本系统通过 `lb_simple.py` 调用 LongBridge CLI，不依赖 Python SDK：

```
数据流:
  lb_simple.py → longbridge CLI → ~/.longbridge/openapi/tokens/<client_id>
                      ↓
               gRPC (openapi.longbridge.cn)
```

**调用方式：**
```bash
python3 lb_simple.py quote AAPL.US         # 实时行情（含volume/turnover）
python3 lb_simple.py candlesticks AAPL day 30  # K线数据
python3 lb_simple.py positions               # 持仓
python3 lb_simple.py account                 # 账户
```

**返回数据示例：**
```json
{
  "success": true,
  "source": "longbridge-cli",
  "symbol": "AAPL.US",
  "last_done": 270.23,
  "prev_close": 263.4,
  "open": 266.96,
  "high": 272.3,
  "low": 266.72,
  "volume": 61436228,
  "turnover": 16580011426.0
}
```

---

## 四、数据库密钥存储

数据库中的密钥是 **AES-256-GCM 加密**的：

| key | 密码（用于解密） | 说明 |
|-----|----------------|------|
| `LONGBRIDGE_APP_KEY` | `LONGBRIDGE_APP_KEY` | App Key |
| `LONGBRIDGE_APP_SECRET` | `LONGBRIDGE_APP_SECRET` | App Secret |
| `LONGBRIDGE_TOKEN` | `LONGBRIDGE_TOKEN` | OAuth Access Token（CLI 的 token 不适用） |

**注意：** 每个 secret 用自己的 key 名作为解密密码，不是统一用 `LONGBRIDGE_APP_KEY`。

---

## 五、常见问题

### Q: Python SDK 返回 401004 token invalid？
A: 原因有两个：
1. API Base URL 错了 — Python SDK 默认用 `.com`，但应该用 `.cn`
2. Token 不兼容 — CLI 的 token 是 gRPC token，Python SDK 需要 OAuth 颁发的 REST token
**解决：** 用 CLI 而不是 Python SDK

### Q: CLI 可以获取 K 线吗？
A: 可以！
```bash
longbridge kline AAPL.US --period day --count 30 --format json
longbridge kline AAPL.US --period 1h --count 100 --format json
longbridge kline history AAPL.US --start 2026-01-01 --end 2026-03-31 --format json
```

### Q: Token 过期了怎么办？
A: CLI 的 token 会自动刷新，不需要手动处理。
如果是 Python SDK，需要重新获取 token。

### Q: 如何确认 CLI 已登录？
```bash
longbridge auth status --format json
# 输出 {"status": "valid"} 表示正常
```

---

## 六、相关文件

| 文件 | 说明 |
|------|------|
| `/root/lianghua/apps/server/scripts/lb_simple.py` | LongBridge 数据获取脚本 |
| `/root/lianghua/apps/server/src/services/marketDataProvider.ts` | 多源行情提供者 |
| `~/.longbridge/openapi/tokens/<client_id>` | CLI Token 文件 |
| `/root/lianghua/apps/server/src/services/longbridge-py.ts` | 旧版 Python SDK 封装（已废弃） |
