# 收益曲线模块 - 技术规格

> @author 大冬瓜 (DaDongGua)
> @date 2026-03-21
> @description 收益曲线模块设计与实现方案

## 一、数据模型

### 新增 Prisma Model: PortfolioSnapshot

| 字段 | 类型 | 说明 |
|------|------|------|
| id | String | 主键 |
| accountId | String | 关联账户 |
| date | DateTime | 快照日期（每日一条） |
| totalAsset | Decimal | 总资产 |
| marketValue | Decimal | 持仓市值 |
| balance | Decimal | 现金余额 |
| dayReturn | Decimal | 当日收益 |
| dayReturnPct | Decimal | 当日收益率 |
| totalReturn | Decimal | 累计收益 |
| totalReturnPct | Decimal | 累计收益率 |
| positions | Json | 持仓明细快照 |
| createdAt | DateTime | 创建时间 |

## 二、后端 API

### GET /api/v1/equity-curve
获取收益曲线数据（最近30天）

**响应：**
```json
{
  "code": 0,
  "data": {
    "summary": {
      "totalAsset": 138000,
      "dayReturn": 2500,
      "dayReturnPct": 1.84,
      "totalReturn": 38000,
      "totalReturnPct": 38.0
    },
    "curve": [
      { "date": "2026-02-20", "value": 100000, "dayReturn": 0, "dayReturnPct": 0 },
      { "date": "2026-02-21", "value": 101200, "dayReturn": 1200, "dayReturnPct": 1.2 },
      ...
    ]
  }
}
```

### GET /api/v1/equity-curve/daily?from=2026-01-01&to=2026-03-21
按日期范围获取收益曲线

### POST /api/v1/equity-curve/snapshot
手动触发保存当日快照（定时任务自动调用）

## 三、前端实现

### Dashboard 收益曲线卡片
- ECharts 面积图（渐变填充）
- X轴：日期，Y轴：总资产
- 悬浮提示：日期、总资产、当日收益、累计收益率
- 右上角统计：总资产 | 今日收益 | 累计收益 | 累计收益率

### 交互
- 切换时间范围：近7天 / 近30天 / 近3月 / 近1年
- 鼠标悬停显示详细数据

## 四、实现步骤

1. [ ] Prisma Schema 添加 PortfolioSnapshot 模型
2. [ ] 后端 /api/v1/equity-curve 三个接口
3. [ ] 定时任务：每日收盘后自动保存快照
4. [ ] 前端 Dashboard ECharts 收益曲线
5. [ ] 收益统计卡片
6. [ ] 单元测试验证

## 五、约束

- 初始本金固定为 100000 USD（模拟盘）
- 数据不足时显示空状态而非报错
- 模拟盘：生成近30天模拟数据用于展示
