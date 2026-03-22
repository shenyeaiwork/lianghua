# 梁花量化系统 - 策略信号模块规格

> 版本: v1.0 | 日期: 2026-03-21

---

## 一、概述

实现策略信号生成系统，包括：
1. 信号生成引擎（网格/动量/RSI）
2. 风控检查服务
3. 前端信号展示面板

---

## 二、后端实现

### 2.1 信号生成服务 `services/signalGenerator.ts`

```typescript
// 支持的信号类型
type SignalType = 'grid' | 'momentum' | 'rsi' | 'ai';
type Direction = 'buy' | 'sell';

// 信号生成器接口
interface SignalGenerator {
  name: string;
  type: SignalType;
  generate(params: {
    symbol: string;
    price: number;
    history: KLine[];
    positions: Position[];
  }): SignalResult[];
}

// 信号结果
interface SignalResult {
  id: string;
  symbol: string;
  direction: Direction;
  strength: number;      // 0-1
  price: number;          // 触发价格
  reason: string;         // 原因描述
  strategy: SignalType;
  expiresAt: Date;       // 过期时间
  metadata: {
    triggerCondition?: string;
    targetPrice?: number;
    stopLoss?: number;
  };
}
```

### 2.2 信号策略实现

#### 网格交易策略 (grid)
```
逻辑：
1. 设置网格上下限（如 ±5%）
2. 设置网格数量（如 10 档）
3. 价格触及网格线时触发信号
4. 下方网格触发买入，上方网格触发卖出

参数：
- gridRange: 0.05 (5% 范围)
- gridLevels: 10 (10档)
- positionSize: 100 (每次买卖数量)
```

#### 动量突破策略 (momentum)
```
逻辑：
1. 计算N日最高价/最低价
2. 价格突破N日高点 → 买入信号
3. 价格跌破N日低点 → 卖出信号

参数：
- period: 20 (N日)
- confirmBars: 1 (确认K线数)
```

#### RSI 超买超卖策略 (rsi)
```
逻辑：
1. 计算 RSI(14)
2. RSI < 30 → 超卖 → 买入信号
3. RSI > 70 → 超买 → 卖出信号

参数：
- period: 14
- oversold: 30
- overbought: 70
```

### 2.3 风控检查服务 `services/riskChecker.ts`

```typescript
// 风控规则
const RISK_RULES = {
  maxSinglePosition: 0.2,      // 单只最大20%
  maxSectorPosition: 0.4,      // 单行业最大40%
  maxTotalPosition: 0.95,     // 总仓位最大95%
  singleStopLoss: -0.08,       // 个股止损-8%
  totalStopLoss: -0.1,         // 总仓位止损-10%
  maxDailyTrades: 10,          // 日交易次数上限
  minHoldingDays: 1,           // 最少持仓天数
  minCashRatio: 0.05,          // 最小现金比例5%
};

// 风控检查结果
interface RiskCheckResult {
  passed: boolean;
  rejected: boolean;
  errors: string[];           // 拒绝原因
  warnings: string[];         // 警告信息
  details: {
    currentPosition: number;  // 当前仓位
    singlePosition: number;    // 单只仓位
    dailyTradeCount: number;   // 今日交易次数
    estimatedCashAfter: number; // 预计交易后现金
  };
}
```

### 2.4 API 接口

#### 信号相关
| Method | Path | 说明 |
|--------|------|------|
| GET | /api/v1/signals | 获取信号列表 |
| GET | /api/v1/signals/:id | 获取信号详情 |
| POST | /api/v1/signals/generate | 触发信号生成 |
| POST | /api/v1/signals/:id/execute | 执行信号 |
| DELETE | /api/v1/signals/:id | 取消信号 |

#### 风控相关
| Method | Path | 说明 |
|--------|------|------|
| POST | /api/v1/risk/check | 风控检查 |
| GET | /api/v1/risk/status | 风控状态 |

#### 策略相关
| Method | Path | 说明 |
|--------|------|------|
| GET | /api/v1/strategies | 获取策略列表 |
| POST | /api/v1/strategies | 创建策略 |
| PUT | /api/v1/strategies/:id | 更新策略参数 |

---

## 三、前端实现

### 3.1 页面结构

```
src/pages/Signals/
├── Signals.tsx          # 信号面板主页面
├── components/
│   ├── SignalCard.tsx   # 信号卡片
│   ├── SignalFilters.tsx # 筛选器
│   └── SignalDetail.tsx # 信号详情弹窗
```

### 3.2 功能

#### 信号列表
- 展示所有信号（买入/卖出）
- 支持按策略类型、状态、标的筛选
- 显示信号强度、原因、过期时间
- 操作：执行/取消信号

#### 信号统计
- 今日买入/卖出信号数量
- 各策略信号分布
- 信号执行成功率

#### 策略管理
- 策略开关（启用/暂停）
- 策略参数调整
- 策略状态监控

---

## 四、数据流

```
[行情数据] → [信号生成器] → [信号存储] → [API] → [前端展示]
                ↓
           [风控检查]
                ↓
           [订单执行] → [LongPort API]
```

---

## 五、验收标准

### 后端
- [ ] GET /api/v1/signals 返回信号列表
- [ ] POST /api/v1/signals/generate 生成网格/动量/RSI信号
- [ ] POST /api/v1/risk/check 风控校验通过/拒绝
- [ ] 信号存储到 Prisma Signal 表

### 前端
- [ ] 信号列表页面显示所有信号
- [ ] 信号卡片显示：标的、方向、强度、原因、过期时间
- [ ] 支持筛选：策略类型、状态、标的
- [ ] 执行/取消信号按钮

### 风控
- [ ] 单只仓位超20%拒绝
- [ ] 总仓位超95%拒绝
- [ ] 日交易次数超10拒绝
- [ ] RSI/动量信号支持

---

## 六、文件结构

```
apps/server/src/
├── services/
│   ├── signalGenerator.ts   # [新建] 信号生成器
│   ├── strategies/
│   │   ├── gridStrategy.ts  # [新建] 网格策略
│   │   ├── momentumStrategy.ts  # [新建] 动量策略
│   │   └── rsiStrategy.ts  # [新建] RSI策略
│   └── riskChecker.ts      # [新建] 风控检查器
├── modules/
│   ├── signals.ts          # [新建] 信号API路由
│   ├── risk.ts             # [新建] 风控API路由
│   └── strategies.ts      # [新建] 策略API路由
└── app.ts                  # [修改] 注册新路由

apps/web/src/
├── pages/
│   └── Signals/
│       ├── Signals.tsx     # [新建]
│       └── components/     # [新建]
└── App.tsx                 # [修改] 添加路由
```

---

## 七、模拟数据（开发测试用）

```typescript
const MOCK_SIGNALS = [
  {
    symbol: 'NVDA',
    direction: 'buy',
    strength: 0.85,
    price: 890.50,
    reason: 'RSI超卖(28) + 网格下轨触及',
    strategy: 'rsi',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  },
  {
    symbol: 'AAPL',
    direction: 'sell',
    strength: 0.72,
    price: 180.00,
    reason: '动量突破20日高点',
    strategy: 'momentum',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  },
  {
    symbol: 'MSFT',
    direction: 'buy',
    strength: 0.65,
    price: 385.00,
    reason: '网格第3档买入',
    strategy: 'grid',
    expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
  },
];
```
