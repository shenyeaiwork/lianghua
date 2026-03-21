# 梁花量化交易系统 - 技术架构设计文档

> @author 大冬瓜 (DaDongGua)
> @date 2026-03-21
> @description 系统技术架构设计文档
> 版本：v1.0  
> 日期：2026-03-21  
> 状态：技术架构设计

---

## 1. 技术栈选型

### 1.1 后端技术栈

| 技术 | 选型 | 理由 |
|------|------|------|
| **运行时** | Node.js 20.x | 异步非阻塞，适合IO密集型交易系统 |
| **框架** | Express.js | 轻量灵活，社区成熟，生态丰富 |
| **ORM** | Prisma | 类型安全，自动迁移，开发效率高 |
| **数据库** | PostgreSQL | 可靠的事务支持，复杂查询能力强 |
| **缓存** | Redis | 高速缓存，实时状态存储，Pub/Sub |
| **任务队列** | Bull + Redis | 分布式任务队列，支持延迟任务 |
| **实时通信** | Socket.io | WebSocket封装，支持 rooms |
| **日志** | Winston + Pino | 结构化日志，支持多传输 |
| **API文档** | Swagger/OpenAPI | 接口可视化，自动生成文档 |

### 1.2 前端技术栈

| 技术 | 选型 | 理由 |
|------|------|------|
| **框架** | React 18 | 组件化，生态成熟 |
| **构建** | Vite | 快速冷启动，HMR优秀 |
| **UI框架** | Tailwind CSS | 原子化CSS，定制灵活 |
| **图表** | ECharts | 功能强大，支持K线/收益率曲线 |
| **状态管理** | Zustand | 轻量，简洁，TypeScript友好 |
| **路由** | React Router 6 | SPA标准路由 |
| **HTTP** | Axios | 请求拦截，统一错误处理 |
| **实时** | Socket.io-client | 与后端WebSocket通信 |

### 1.3 基础设施

| 组件 | 选型 |
|------|------|
| **进程管理** | PM2 |
| **反向代理** | Nginx |
| **容器化** | Docker + Docker Compose |

---

## 2. 系统架构设计

### 2.1 整体架构图

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              用户层                                       │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                    Web 前端 (React + Vite)                      │   │
│  │  Dashboard │ 账户 │ 持仓交易 │ 策略执行 │ Agent工作台           │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                             API 网关层                                    │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────┐  │
│  │   REST API      │  │   WebSocket     │  │   Agent 消息总线        │  │
│  │   /api/v1/*     │  │   /ws            │  │   /agent/*             │  │
│  └─────────────────┘  └─────────────────┘  └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        ▼                           ▼                           ▼
┌───────────────┐          ┌───────────────┐          ┌───────────────┐
│  业务服务层    │          │  Agent 服务层  │          │  交易服务层    │
│               │          │               │          │               │
│ - Account     │          │ - Trader      │          │ - LongBridge  │
│ - Position    │          │ - Optimizer   │          │ - Order       │
│ - Strategy    │          │ - MessageBus  │          │ - Quote       │
│ - Analytics   │          │               │          │               │
└───────────────┘          └───────────────┘          └───────────────┘
        │                           │                           │
        └───────────────────────────┼───────────────────────────┘
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                              数据层                                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │
│  │ PostgreSQL  │  │    Redis    │  │  文件存储   │  │  日志存储   │   │
│  │ (主数据库)   │  │ (缓存/队列)  │  │ (本地/OSS)  │  │  (文件/ES)  │   │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

### 2.2 模块划分

#### 后端模块 (src/server/)

```
src/
├── app.ts                    # Express 应用入口
├── config/                   # 配置文件
│   ├── database.ts          # 数据库连接配置
│   ├── redis.ts             # Redis 配置
│   ├── longbridge.ts        # LongBridge 配置
│   └── env.ts               # 环境变量
├── modules/                 # 业务模块
│   ├── account/             # 账户模块
│   │   ├── account.controller.ts
│   │   ├── account.service.ts
│   │   └── account.routes.ts
│   ├── position/            # 持仓模块
│   │   ├── position.controller.ts
│   │   ├── position.service.ts
│   │   └── position.routes.ts
│   ├── order/               # 订单/交易模块
│   │   ├── order.controller.ts
│   │   ├── order.service.ts
│   │   └── order.routes.ts
│   ├── strategy/            # 策略模块
│   │   ├── strategy.controller.ts
│   │   ├── strategy.service.ts
│   │   └── strategy.routes.ts
│   └── analytics/           # 数据分析模块
│       ├── analytics.controller.ts
│       ├── analytics.service.ts
│       └── analytics.routes.ts
├── agents/                  # Agent 系统
│   ├── base/                # Agent 基类
│   │   └── base.agent.ts
│   ├── trader/              # 量化交易员 Agent
│   │   ├── trader.agent.ts
│   │   ├── signals/         # 信号生成
│   │   └── executor/        # 订单执行
│   ├── optimizer/           # 策略优化师 Agent
│   │   ├── optimizer.agent.ts
│   │   ├── analyzer/       # 复盘分析
│   │   └── tuner/          # 参数调优
│   └── messagebus/          # Agent 消息总线
│       ├── messagebus.ts
│       └── events.ts
├── services/                 # 公共服务
│   ├── longbridge/          # LongBridge SDK 封装
│   │   ├── client.ts
│   │   ├── quote.ts
│   │   └── trade.ts
│   ├── scheduler/           # 任务调度
│   │   └── scheduler.service.ts
│   └── websocket/          # WebSocket 服务
│       └── ws.service.ts
├── middleware/               # 中间件
│   ├── auth.ts
│   ├── error.ts
│   └── validate.ts
├── utils/                   # 工具函数
│   ├── logger.ts
│   ├── helpers.ts
│   └── constants.ts
└── types/                   # TypeScript 类型
    ├── index.ts
    └── enums.ts
```

#### 前端模块 (src/)

```
src/
├── main.tsx                 # React 入口
├── App.tsx                  # 根组件 + 路由
├── api/                     # API 层
│   ├── client.ts           # Axios 实例
│   ├── account.ts
│   ├── position.ts
│   ├── order.ts
│   ├── strategy.ts
│   ├── agent.ts
│   └── websocket.ts
├── components/             # 通用组件
│   ├── ui/                 # 基础 UI 组件
│   ├── layout/             # 布局组件
│   ├── charts/             # 图表组件
│   └── common/             # 公共组件
├── pages/                  # 页面组件
│   ├── Dashboard/          # 总览页
│   ├── Account/            # 账户页
│   ├── Positions/          # 持仓交易页
│   ├── Strategy/           # 策略执行页
│   └── AgentWorkbench/     # Agent 工作台
├── stores/                  # 状态管理 (Zustand)
│   ├── account.store.ts
│   ├── position.store.ts
│   ├── agent.store.ts
│   └── ui.store.ts
├── hooks/                   # 自定义 Hooks
│   ├── useWebSocket.ts
│   ├── useAgent.ts
│   └── useMarketData.ts
├── types/                   # TypeScript 类型
│   └── index.ts
└── utils/                   # 工具函数
    ├── formatters.ts
    └── validators.ts
```

---

## 3. Agent 系统设计

### 3.1 Agent 架构

```
┌─────────────────────────────────────────────────────────────────┐
│                        Agent 工作台 (Web)                        │
│   ┌─────────────────────┐     ┌─────────────────────┐         │
│   │   📈 量化交易员       │     │   📝 策略优化师       │         │
│   │   Trader Agent      │     │   Optimizer Agent   │         │
│   │   工作中/空闲/离线   │     │   工作中/空闲/离线   │         │
│   └─────────────────────┘     └─────────────────────┘         │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Agent 消息总线 (MessageBus)                  │
│                                                                  │
│   ┌──────────┐    Event: signal.created    ┌──────────┐        │
│   │  Trader │ ──────────────────────────▶ │ Optimizer│        │
│   │ Agent   │ ◀──────────────────────────  │ Agent    │        │
│   └──────────┘    Event: params.updated   └──────────┘        │
│                                                                  │
│   Events:                                                        │
│   - signal.created (交易信号产生)                                 │
│   - order.executed (订单执行完成)                                 │
│   - market.closed (收盘)                                         │
│   - params.updated (参数更新)                                     │
│   - review.completed (复盘完成)                                  │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Agent 核心引擎                               │
│                                                                  │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │                    Trader Agent                          │  │
│   │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │  │
│   │  │ MarketData  │  │  Strategy   │  │   Executor      │  │  │
│   │  │ Collector  │─▶│  Engine     │─▶│   (下单执行)    │  │  │
│   │  └─────────────┘  └─────────────┘  └─────────────────┘  │  │
│   │       │               │                   │              │  │
│   │       ▼               ▼                   ▼              │  │
│   │   ┌─────────────────────────────────────────────┐       │  │
│   │   │            Signal Generator                  │       │  │
│   │   │    (技术分析 + 机器学习 → 交易信号)           │       │  │
│   │   └─────────────────────────────────────────────┘       │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                  │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │                   Optimizer Agent                        │  │
│   │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │  │
│   │  │   Daily     │  │  Backtest   │  │   Parameter     │  │  │
│   │  │   Review    │─▶│  Analyzer   │─▶│   Tuner         │  │  │
│   │  └─────────────┘  └─────────────┘  └─────────────────┘  │  │
│   │       │               │                   │              │  │
│   │       ▼               ▼                   ▼              │  │
│   │   ┌─────────────────────────────────────────────┐       │  │
│   │   │            Report Generator                 │       │  │
│   │   │    (生成复盘报告 + 优化建议)                  │       │  │
│   │   └─────────────────────────────────────────────┘       │  │
│   └─────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### 3.2 Agent 状态机

#### 量化交易员 (Trader Agent)

```
┌─────────┐
│  IDLE   │ (空闲)
└────┬────┘
     │ start
     ▼
┌─────────┐   market_open    ┌─────────┐
│STARTING │ ───────────────▶ │RUNNING  │
└────┬────┘                  └────┬────┘
     │                           │
     │ market_close / stop      │ signal detected
     ▼                           ▼
┌─────────┐                  ┌─────────┐
│STOPPED  │ ◀──────────────── │ANALYZING│
└─────────┘                  └─────────┘
```

#### 策略优化师 (Optimizer Agent)

```
┌─────────┐
│  IDLE   │ (等待触发)
└────┬────┘
     │ scheduled / manual
     ▼
┌─────────┐   analyzing    ┌─────────┐
│STARTING │ ───────────────▶ │ANALYZING│
└────┬────┘                  └────┬────┘
     │                           │
     │ completed                 │ optimization needed
     ▼                           ▼
┌─────────┐                  ┌─────────┐
│GENERATED│ ◀──────────────── │OPTIMIZING│
└─────────┘                  └─────────┘
     │
     │ params applied
     ▼
┌─────────┐
│APPLIED  │
└─────────┘
```

### 3.3 Agent 协作流程

```
┌────────────────────────────────────────────────────────────────────┐
│                           日间交易流程                              │
└────────────────────────────────────────────────────────────────────┘

   ┌─────────────┐         ┌─────────────┐         ┌─────────────┐
   │   市场数据   │         │   Trader    │         │  LongBridge │
   │  收集器      │────────▶│   Agent     │────────▶│   交易执行   │
   └─────────────┘         └──────┬──────┘         └─────────────┘
                                  │
                                  │ 信号生成
                                  ▼
                         ┌─────────────────┐
                         │  消息总线广播    │
                         │ signal.created  │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │  执行交易订单    │
                         │  记录交易日志    │
                         └─────────────────┘


┌────────────────────────────────────────────────────────────────────┐
│                           收盘后流程                               │
└────────────────────────────────────────────────────────────────────┘

   ┌─────────────┐         ┌─────────────┐         ┌─────────────┐
   │  定时触发    │         │  Optimizer  │         │   Trader    │
   │  (16:00)    │────────▶│   Agent     │────────▶│   Agent     │
   └─────────────┘         └──────┬──────┘         └─────────────┘
                                  │
                                  │ 复盘分析
                                  ▼
                         ┌─────────────────┐
                         │  生成优化报告    │
                         │ params.updated  │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │  更新策略参数    │
                         │  下个交易日生效  │
                         └─────────────────┘
```

### 3.4 消息事件定义

```typescript
// events.ts
export enum AgentEvent {
  // Trader Agent 事件
  SIGNAL_CREATED = 'signal.created',
  SIGNAL_EXECUTED = 'signal.executed',
  SIGNAL_CANCELLED = 'signal.cancelled',
  ORDER_PLACED = 'order.placed',
  ORDER_FILLED = 'order.filled',
  ORDER_FAILED = 'order.failed',
  
  // Optimizer Agent 事件
  REVIEW_STARTED = 'review.started',
  REVIEW_COMPLETED = 'review.completed',
  OPTIMIZATION_STARTED = 'optimization.started',
  OPTIMIZATION_COMPLETED = 'optimization.completed',
  PARAMS_UPDATED = 'params.updated',
  
  // 系统事件
  MARKET_OPEN = 'market.open',
  MARKET_CLOSE = 'market.close',
  AGENT_STATUS_CHANGED = 'agent.status.changed',
}

export interface AgentMessage {
  id: string;
  event: AgentEvent;
  source: 'trader' | 'optimizer' | 'system';
  timestamp: number;
  payload: any;
}
```

---

## 4. API 设计

### 4.1 REST API 列表

#### 账户 API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/account | 获取账户信息 |
| GET | /api/v1/account/balance | 获取账户余额 |
| POST | /api/v1/account/bind | 绑定 LongBridge 账户 |
| DELETE | /api/v1/account/unbind | 解绑账户 |
| GET | /api/v1/account/flows | 资金流水记录 |

#### 持仓 API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/positions | 获取当前持仓列表 |
| GET | /api/v1/positions/:symbol | 获取特定持仓详情 |
| GET | /api/v1/positions/:symbol/pnl | 获取持仓盈亏 |

#### 订单/交易 API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/orders | 交易历史 |
| GET | /api/v1/orders/:id | 订单详情 |
| POST | /api/v1/orders | 下单 |
| DELETE | /api/v1/orders/:id | 撤单 |
| GET | /api/v1/signals | 信号队列 |
| POST | /api/v1/signals/:id/execute | 执行信号 |

#### 策略 API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/strategies | 策略列表 |
| GET | /api/v1/strategies/:id | 策略详情 |
| POST | /api/v1/strategies | 创建策略 |
| PUT | /api/v1/strategies/:id | 更新策略 |
| DELETE | /api/v1/strategies/:id | 删除策略 |
| GET | /api/v1/backtests | 回测结果 |
| POST | /api/v1/backtests | 发起回测 |

#### Agent API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/agents | Agent 状态列表 |
| GET | /api/v1/agents/:id | Agent 详情 |
| GET | /api/v1/agents/:id/logs | Agent 日志 |
| POST | /api/v1/agents/:id/start | 启动 Agent |
| POST | /api/v1/agents/:id/stop | 停止 Agent |
| POST | /api/v1/agents/:id/pause | 暂停 Agent |

#### 数据分析 API

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/analytics/overview | 总览数据 |
| GET | /api/v1/analytics/returns | 收益率数据 |
| GET | /api/v1/analytics/equity-curve | 权益曲线 |
| GET | /api/v1/analytics/win-rate | 胜率统计 |

### 4.2 WebSocket 消息

```typescript
// 客户端 → 服务器
type WSClientMessage = 
  | { type: 'subscribe'; channel: 'market' | 'position' | 'order' | 'agent' }
  | { type: 'unsubscribe'; channel: string }
  | { type: 'agent_command'; agentId: string; command: 'start' | 'stop' | 'pause' };

// 服务器 → 客户端
type WSServerMessage = 
  | { type: 'market_update'; data: MarketData }
  | { type: 'position_update'; data: Position }
  | { type: 'order_update'; data: Order }
  | { type: 'agent_status'; agentId: string; status: AgentStatus }
  | { type: 'agent_log'; agentId: string; log: AgentLogEntry }
  | { type: 'signal'; data: TradingSignal };
```

---

## 5. 数据库设计

### 5.1 核心表结构

```prisma
// schema.prisma

// ============ 账户模块 ============

model Account {
  id            String    @id @default(cuid())
  userId        String    @map("user_id")
  broker        String    // 券商: longbridge
  accountType   String    @map("account_type") // real / sim
  accountNo     String?   @map("account_no")   // 券商账户号
  status        String    @default("active")   // active / suspended / closed
  balance       Decimal   @default(0)          // 账户余额
  available     Decimal   @default(0)          // 可用资金
  marketValue   Decimal   @default(0)          @map("market_value") // 持仓市值
  totalAsset    Decimal   @default(0)          @map("total_asset")  // 总资产
  currency      String    @default("CNY")
  createdAt     DateTime  @default(now())      @map("created_at")
  updatedAt     DateTime  @updatedAt          @map("updated_at")
  
  positions     Position[]
  orders        Order[]
  flows         AccountFlow[]
  
  @@map("accounts")
}

model AccountFlow {
  id          String    @id @default(cuid())
  accountId   String    @map("account_id")
  type        String    // deposit / withdraw / buy / sell / dividend / fee
  amount      Decimal
  balance     Decimal   // 变动后余额
  symbol      String?   // 股票代码 (交易相关)
  quantity    Int?      // 数量 (交易相关)
  orderId     String?   @map("order_id")
  remark      String?
  occurredAt  DateTime  @default(now()) @map("occurred_at")
  createdAt   DateTime  @default(now()) @map("created_at")
  
  account     Account   @relation(fields: [accountId], references: [id])
  
  @@map("account_flows")
}

// ============ 持仓模块 ============

model Position {
  id          String    @id @default(cuid())
  accountId   String    @map("account_id")
  symbol      String    // 股票代码
  name        String?   // 股票名称
  quantity    Int       // 持仓数量
  avgCost     Decimal   @map("avg_cost")    // 平均成本
  currentPrice Decimal  @map("current_price") // 当前价格
  marketValue Decimal   @map("market_value")  // 市值
  floatPnl    Decimal   @map("float_pnl")    // 浮动盈亏
  realizedPnl Decimal   @default(0) @map("realized_pnl") // 已实现盈亏
  positionPnl Decimal   @map("position_pnl") // 持仓盈亏
  ratio       Decimal   // 仓位占比
  updatedAt   DateTime  @updatedAt @map("updated_at")
  
  account     Account   @relation(fields: [accountId], references: [id])
  orders      Order[]
  
  @@unique([accountId, symbol])
  @@map("positions")
}

// ============ 订单/交易模块 ============

model Order {
  id            String    @id @default(cuid())
  accountId     String    @map("account_id")
  symbol        String
  name          String?
  direction     String    // buy / sell
  type          String    // market / limit
  price         Decimal?
  quantity      Int
  filledQty     Int       @default(0) @map("filled_qty")
  avgPrice      Decimal?  @map("avg_price")
  status        String    // pending / filled / partial / cancelled / failed
  orderId       String?   @map("order_id")   // 券商订单号
  orderType     String    @map("order_type") // 策略单/手动单
  strategyId    String?   @map("strategy_id")
  signalId      String?   @map("signal_id")
  remark        String?
  submittedAt   DateTime? @map("submitted_at")
  filledAt      DateTime? @map("filled_at")
  cancelledAt   DateTime? @map("cancelled_at")
  createdAt     DateTime  @default(now()) @map("created_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")
  
  account       Account   @relation(fields: [accountId], references: [id])
  position      Position? @relation(fields: [accountId, symbol], references: [accountId, symbol])
  
  @@map("orders")
}

// ============ 策略模块 ============

model Strategy {
  id          String    @id @default(cuid())
  name        String
  description String?
  type        String    // trend / mean_reversion / breakout / ai
  status      String    @default("inactive") // active / inactive / testing
  params      Json      // 策略参数 JSON
  signals     Signal[]
  backtests   Backtest[]
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  
  @@map("strategies")
}

model Signal {
  id          String    @id @default(cuid())
  strategyId  String    @map("strategy_id")
  symbol      String
  direction   String    // buy / sell
  strength    Decimal   // 信号强度 0-1
  price       Decimal?  // 触发价格
  status      String    @default("pending") // pending / executed / cancelled / expired
  orderId     String?   @map("order_id")
  executedAt  DateTime? @map("executed_at")
  expiresAt   DateTime? @map("expires_at")
  reason      String?   // 信号生成原因
  metadata    Json?     // 额外信息
  createdAt   DateTime  @default(now()) @map("created_at")
  
  strategy    Strategy  @relation(fields: [strategyId], references: [id])
  order       Order?    @relation(fields: [orderId], references: [id])
  
  @@map("signals")
}

model Backtest {
  id          String    @id @default(cuid())
  strategyId  String    @map("strategy_id")
  name        String?
  startDate   DateTime  @map("start_date")
  endDate     DateTime  @map("end_date")
  initialCapital Decimal @map("initial_capital")
  finalCapital Decimal  @map("final_capital")
  totalReturn Decimal   @map("total_return")    // 总收益率
  annualReturn Decimal  @map("annual_return")   // 年化收益率
  sharpeRatio Decimal?   @map("sharpe_ratio")
  maxDrawdown Decimal?   @map("max_drawdown")
  winRate     Decimal?   @map("win_rate")
  tradeCount  Int        @map("trade_count")
  details     Json?      // 详细数据
  status      String     @default("running") // running / completed / failed
  startedAt   DateTime   @default(now()) @map("started_at")
  completedAt DateTime?  @map("completed_at")
  
  strategy    Strategy   @relation(fields: [strategyId], references: [id])
  
  @@map("backtests")
}

// ============ Agent 模块 ============

model Agent {
  id          String    @id @default(cuid())
  name        String
  role        String    // trader / optimizer
  description String?
  status      String    @default("idle") // idle / running / paused / stopped / error
  config      Json      // Agent 配置
  lastActiveAt DateTime? @map("last_active_at")
  startedAt   DateTime? @map("started_at")
  stoppedAt   DateTime? @map("stopped_at")
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  
  logs        AgentLog[]
  tasks       AgentTask[]
  
  @@map("agents")
}

model AgentLog {
  id          String    @id @default(cuid())
  agentId     String    @map("agent_id")
  level       String    // debug / info / warn / error
  category    String    // system / trading / analysis / optimization
  message     String
  metadata    Json?
  createdAt   DateTime  @default(now()) @map("created_at")
  
  agent       Agent     @relation(fields: [agentId], references: [id], onDelete: Cascade)
  
  @@index([agentId, createdAt])
  @@map("agent_logs")
}

model AgentTask {
  id          String    @id @default(cuid())
  agentId     String    @map("agent_id")
  type        String    // analyze / trade / optimize / review
  status      String    @default("pending") // pending / running / completed / failed
  progress    Int       @default(0) // 0-100
  result      Json?
  error       String?
  startedAt   DateTime? @map("started_at")
  completedAt DateTime? @map("completed_at")
  createdAt   DateTime  @default(now()) @map("created_at")
  
  agent       Agent     @relation(fields: [agentId], references: [id], onDelete: Cascade)
  
  @@index([agentId, status])
  @@map("agent_tasks")
}

// ============ 系统配置 ============

model Config {
  id        String   @id @default(cuid())
  key       String   @unique
  value     Json
  remark    String?
  updatedAt DateTime @updatedAt @map("updated_at")
  
  @@map("configs")
}

model AuditLog {
  id          String    @id @default(cuid())
  userId      String?   @map("user_id")
  action      String
  resource    String
  resourceId  String?   @map("resource_id")
  details     Json?
  ip          String?
  userAgent   String?   @map("user_agent")
  createdAt   DateTime  @default(now()) @map("created_at")
  
  @@index([userId, createdAt])
  @@index([action, resource])
  @@map("audit_logs")
}
```

### 5.2 Redis 数据结构

| Key | 类型 | 描述 |
|-----|------|------|
| `market:quote:{symbol}` | Hash | 实时行情 |
| `agent:status:{agentId}` | Hash | Agent 实时状态 |
| `agent:logs:{agentId}` | List | Agent 最近日志 (Laravel-style) |
| `signal:queue` | List | 待执行信号队列 |
| `order:pending` | Set | 待处理订单 |
| `session:{token}` | String | 用户会话 |
| `rate:limit:{ip}` | String | API 限流 |

---

## 6. 目录结构设计

```
lianghua/
├── docker-compose.yml          # Docker 编排
├── Dockerfile                   # 应用镜像
├── nginx.conf                   # Nginx 配置
├── package.json                 # 根 package.json ( workspaces )
├── pnpm-workspace.yaml          # pnpm 工作空间
│
├── apps/
│   ├── server/                  # 后端应用
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   ├── src/
│   │   │   ├── app.ts
│   │   │   ├── server.ts
│   │   │   ├── config/
│   │   │   ├── modules/
│   │   │   ├── agents/
│   │   │   ├── services/
│   │   │   ├── middleware/
│   │   │   ├── utils/
│   │   │   └── types/
│   │   └── dist/                # 编译输出
│   │
│   └── web/                     # 前端应用
│       ├── package.json
│       ├── vite.config.ts
│       ├── tailwind.config.js
│       ├── index.html
│       ├── src/
│       │   ├── main.tsx
│       │   ├── App.tsx
│       │   ├── api/
│       │   ├── components/
│       │   ├── pages/
│       │   ├── stores/
│       │   ├── hooks/
│       │   ├── types/
│       │   └── utils/
│       └── dist/                # 编译输出
│
├── packages/
│   ├── shared/                  # 共享类型/工具
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── types/
│   │       ├── constants.ts
│   │       └── utils.ts
│   │
│   └── longbridge-sdk/          # LongBridge SDK 封装
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── client.ts
│           ├── quote.ts
│           └── trade.ts
│
├── scripts/                     # 脚本
│   ├── dev.sh                  # 开发启动
│   ├── build.sh                # 构建
│   ├── migrate.sh             # 数据库迁移
│   └── seed.sh                 # 种子数据
│
├── docs/                        # 文档
│   ├── API.md
│   ├── DEPLOY.md
│   └── CHANGELOG.md
│
└── README.md
```

---

## 7. 初步实现计划

### 7.1 阶段一：基础设施 (第1周)

| 任务 | 描述 | 预估工时 |
|------|------|----------|
| 项目初始化 | 创建 monorepo 结构，配置 pnpm workspace | 4h |
| Docker 环境 | docker-compose.yml + PostgreSQL + Redis | 8h |
| 后端骨架 | Express + Prisma + 基础中间件 | 8h |
| 前端骨架 | React + Vite + Tailwind + 路由 | 8h |
| 数据库设计 | Prisma schema + 迁移 | 8h |

**交付物**: 骨架项目，可运行 `docker-compose up`

### 7.2 阶段二：核心功能 (第2-3周)

| 任务 | 描述 | 预估工时 |
|------|------|----------|
| LongBridge 集成 | SDK 封装，账户绑定，行情获取 | 16h |
| 账户模块 | 账户信息、余额、资金流水 | 16h |
| 持仓模块 | 持仓列表、盈亏计算 | 16h |
| 订单模块 | 下单、撤单、交易历史 | 16h |
| WebSocket | 实时行情/持仓推送 | 16h |

**交付物**: 基本的交易功能可用

### 7.3 阶段三：策略与回测 (第4周)

| 任务 | 描述 | 预估工时 |
|------|------|----------|
| 策略引擎 | 策略 CRUD，参数管理 | 16h |
| 信号生成 | 信号检测、队列管理 | 16h |
| 回测系统 | 历史回测、绩效分析 | 24h |

**交付物**: 策略管理和回测功能

### 7.4 阶段四：Agent 系统 (第5-6周)

| 任务 | 描述 | 预估工时 |
|------|------|----------|
| Agent 框架 | 基类、状态机、消息总线 | 16h |
| Trader Agent | 市场分析、信号生成、执行 | 24h |
| Optimizer Agent | 复盘分析、参数优化 | 24h |
| Agent 工作台 | 状态展示、日志、任务 | 16h |

**交付物**: 2个 Agent 独立运行

### 7.5 阶段五：前端页面 (第5-7周)

| 任务 | 描述 | 预估工时 |
|------|------|----------|
| Dashboard | 总览页面，K线图，收益曲线 | 16h |
| 账户页面 | 账户信息，资金流水 | 8h |
| 持仓交易 | 持仓列表，交易历史 | 16h |
| 策略执行 | 策略管理，信号队列 | 16h |
| Agent 工作台 | AI 拟人化工位，实时状态 | 24h |

**交付物**: 完整的前端页面

### 7.6 阶段六：测试与优化 (第8周)

| 任务 | 描述 | 预估工时 |
|------|------|----------|
| 单元测试 | 核心业务逻辑测试 | 16h |
| 集成测试 | API 端到端测试 | 16h |
| 性能优化 | 数据库查询优化，缓存策略 | 16h |
| 安全加固 | API 鉴权，输入验证 | 8h |

**交付物**: 可上线的稳定版本

### 7.7 总工时估算

| 阶段 | 预估工时 |
|------|----------|
| 阶段一：基础设施 | 36h |
| 阶段二：核心功能 | 80h |
| 阶段三：策略与回测 | 56h |
| 阶段四：Agent 系统 | 80h |
| 阶段五：前端页面 | 80h |
| 阶段六：测试与优化 | 56h |
| **总计** | **~388h (约 10 人周)** |

---

## 8. 验收标准检查

- [x] **技术栈选型合理** - Node.js + Express + Prisma + React + Vite + Tailwind + ECharts
- [x] **架构设计清晰** - 分层架构 (用户层 → 网关层 → 业务层 → 数据层)
- [x] **2个Agent协作机制明确** - 消息总线 + 事件驱动 + 日间/收盘分工
- [x] **数据库设计覆盖核心功能** - 账户、持仓、订单、策略、Agent

---

## 9. 后续工作

1. **环境准备**: 服务器、Docker、域名
2. **LongBridge 申请**: 开通真实/模拟账户
3. **开发启动**: 按照阶段计划迭代开发
4. **测试验证**: 模拟盘测试策略效果
5. **正式上线**: 切换到真实账户

---

*文档版本: v1.0*  
*最后更新: 2026-03-21*