/**
 * @file simulatedExecutor.ts
 * @description 模拟交易执行器 - 使用 LongBridge 真实行情
 */
import { PrismaClient } from '@prisma/client';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const prisma = new PrismaClient();

// LongBridge Python SDK 脚本路径
const LB_SCRIPT = '/root/lianghua/apps/server/scripts/lb_simple.py';

// 转换股票代码为 LongBridge 格式
function toLBSymbol(symbol: string): string {
  if (symbol.includes('.')) return symbol;
  return `${symbol}.US`;
}

// 调用 LongBridge 获取实时价格
async function getRealPrice(symbol: string): Promise<number> {
  try {
    const lbSymbol = toLBSymbol(symbol);
    const { stdout } = await execFileAsync('python3', [LB_SCRIPT, 'quote', lbSymbol], { timeout: 10000 });
    const data = JSON.parse(stdout.trim());

    if (data.success && data.data?.last_done) {
      const price = data.data.last_done;
      console.log(`📈 ${symbol} 实时价格: $${price}`);
      return price;
    } else {
      console.error(`获取 ${symbol} 价格失败: ${data.error || '未知错误'}`);
    }
  } catch (e: any) {
    console.error(`获取 ${symbol} 价格失败: ${e.message}`);
  }
  return 0;
}

// 获取或创建模拟账户
async function getOrCreateSimAccount() {
  let account = await prisma.account.findFirst({
    where: { accountType: 'sim' },
  });

  if (!account) {
    account = await prisma.account.create({
      data: {
        userId: 'system',
        broker: 'simulated',
        accountType: 'sim',
        accountNo: 'SIM001',
        status: 'active',
        balance: 100000, // 初始10万USD
        available: 100000,
        marketValue: 0,
        totalAsset: 100000,
        currency: 'USD',
      },
    });
    console.log(`💰 创建模拟账户: ${account.id}, 初始资金: $100,000`);
  }

  return account;
}

// 执行买入
async function executeBuy(accountId: string, signal: any) {
  const symbol = signal.symbol;
  const quantity = signal.metadata?.positionSize || 100;
  const signalPrice = Number(signal.price);
  
  // 获取实时价格
  const currentPrice = await getRealPrice(symbol) || signalPrice;
  const executePrice = currentPrice * 1.001; // 1.001 = 0.1% 滑点 + 手续费率
  const totalCost = executePrice * quantity;
  const commission = totalCost * 0.001;

  if (totalCost + commission > Number((await prisma.account.findUnique({ where: { id: accountId } }))?.available || 0)) {
    throw new Error(`资金不足: 需要 $${(totalCost + commission).toFixed(2)}, 可用 $${(await prisma.account.findUnique({ where: { id: accountId } }))?.available}`);
  }

  // 创建订单
  const order = await prisma.order.create({
    data: {
      accountId,
      symbol,
      direction: 'buy',
      type: 'market',
      price: executePrice,
      quantity,
      filledQty: quantity,
      avgPrice: executePrice,
      status: 'filled',
      orderType: 'strategy',
      strategyId: signal.strategyId,
      signalId: signal.id,
      submittedAt: new Date(),
      filledAt: new Date(),
    },
  });

  // 更新或创建持仓
  const existingPos = await prisma.position.findUnique({
    where: { accountId_symbol: { accountId, symbol } },
  });

  if (existingPos) {
    // 加仓: 重新计算平均成本
    const totalQty = existingPos.quantity + quantity;
    const totalCost2 = Number(existingPos.avgCost) * existingPos.quantity + executePrice * quantity;
    const newAvgCost = totalCost2 / totalQty;

    await prisma.position.update({
      where: { id: existingPos.id },
      data: {
        quantity: totalQty,
        avgCost: newAvgCost,
        currentPrice,
        marketValue: currentPrice * totalQty,
        floatPnl: (currentPrice - newAvgCost) * totalQty,
      },
    });
  } else {
    await prisma.position.create({
      data: {
        accountId,
        symbol,
        quantity,
        avgCost: executePrice,
        currentPrice,
        marketValue: currentPrice * quantity,
        floatPnl: (currentPrice - executePrice) * quantity,
        realizedPnl: 0,
        positionPnl: (currentPrice - executePrice) * quantity,
        ratio: 0, // 待计算
      },
    });
  }

  // 扣除资金
  await prisma.account.update({
    where: { id: accountId },
    data: {
      available: { decrement: totalCost + commission },
      marketValue: { increment: totalCost },
    },
  });

  // 记录资金流水
  await prisma.accountFlow.create({
    data: {
      accountId,
      type: 'buy',
      amount: -(totalCost + commission),
      balance: (await prisma.account.findUnique({ where: { id: accountId } }))?.available || 0,
      symbol,
      quantity,
      orderId: order.id,
    },
  });

  console.log(`✅ 买入 ${symbol} x${quantity} @ $${executePrice.toFixed(2)}, 手续费 $${commission.toFixed(2)}`);
  return order;
}

// 执行卖出
async function executeSell(accountId: string, signal: any) {
  const symbol = signal.symbol;
  const quantity = signal.metadata?.positionSize || 10;
  const signalPrice = Number(signal.price);

  const currentPrice = await getRealPrice(symbol) || signalPrice;
  const executePrice = currentPrice * 0.999; // 0.999 = 滑点损耗
  const totalRevenue = executePrice * quantity;
  const commission = totalRevenue * 0.001;

  const position = await prisma.position.findUnique({
    where: { accountId_symbol: { accountId, symbol } },
  });

  if (!position || position.quantity < quantity) {
    throw new Error(`持仓不足: 需要 ${quantity}, 实际 ${position?.quantity || 0}`);
  }

  // 计算已实现盈亏
  const pnl = (executePrice - Number(position.avgCost)) * quantity - commission;

  // 创建订单
  const order = await prisma.order.create({
    data: {
      accountId,
      symbol,
      direction: 'sell',
      type: 'market',
      price: executePrice,
      quantity,
      filledQty: quantity,
      avgPrice: executePrice,
      status: 'filled',
      orderType: 'strategy',
      strategyId: signal.strategyId,
      signalId: signal.id,
      submittedAt: new Date(),
      filledAt: new Date(),
    },
  });

  // 更新持仓
  const remainingQty = position.quantity - quantity;
  if (remainingQty === 0) {
    await prisma.position.delete({ where: { id: position.id } });
  } else {
    await prisma.position.update({
      where: { id: position.id },
      data: {
        quantity: remainingQty,
        currentPrice,
        marketValue: currentPrice * remainingQty,
        floatPnl: (currentPrice - Number(position.avgCost)) * remainingQty,
      },
    });
  }

  // 增加资金
  await prisma.account.update({
    where: { id: accountId },
    data: {
      available: { increment: totalRevenue - commission },
      marketValue: { decrement: totalRevenue },
    },
  });

  // 记录资金流水
  await prisma.accountFlow.create({
    data: {
      accountId,
      type: 'sell',
      amount: totalRevenue - commission,
      balance: (await prisma.account.findUnique({ where: { id: accountId } }))?.available || 0,
      symbol,
      quantity,
      orderId: order.id,
    },
  });

  // 更新信号的 PnL
  await prisma.signal.update({
    where: { id: signal.id },
    data: {
      metadata: {
        ...(signal.metadata || {}),
        pnl,
        pnlPct: pnl / (Number(position.avgCost) * quantity),
        executePrice,
        quantity,
        commission,
      },
    },
  });

  console.log(`✅ 卖出 ${symbol} x${quantity} @ $${executePrice.toFixed(2)}, 盈亏: $${pnl.toFixed(2)}`);
  return order;
}

// 处理单个信号
export async function processSignal(signalId: string): Promise<{ success: boolean; error?: string }> {
  const signal = await prisma.signal.findUnique({
    where: { id: signalId },
    include: { strategy: true },
  });

  if (!signal) return { success: false, error: '信号不存在' };
  if (signal.status !== 'pending') return { success: false, error: '信号状态不是pending' };

  const account = await getOrCreateSimAccount();

  try {
    if (signal.direction === 'buy') {
      await executeBuy(account.id, signal);
    } else {
      await executeSell(account.id, signal);
    }

    // 更新信号状态
    await prisma.signal.update({
      where: { id: signalId },
      data: {
        status: 'executed',
        executedAt: new Date(),
      },
    });

    // 更新账户总资产
    const positions = await prisma.position.findMany({ where: { accountId: account.id } });
    const marketValue = positions.reduce((sum, p) => sum + Number(p.marketValue), 0);
    const available = Number((await prisma.account.findUnique({ where: { id: account.id } }))?.available || 0);
    
    await prisma.account.update({
      where: { id: account.id },
      data: {
        marketValue,
        totalAsset: marketValue + available,
      },
    });

    return { success: true };
  } catch (e: any) {
    console.error(`执行信号失败: ${e.message}`);
    return { success: false, error: e.message };
  }
}

// 更新所有持仓的当前价格
export async function updatePositionsPrice() {
  const positions = await prisma.position.findMany();
  
  for (const pos of positions) {
    const currentPrice = await getRealPrice(pos.symbol);
    if (currentPrice > 0) {
      const floatPnl = (currentPrice - Number(pos.avgCost)) * pos.quantity;
      await prisma.position.update({
        where: { id: pos.id },
        data: {
          currentPrice,
          marketValue: currentPrice * pos.quantity,
          floatPnl,
          positionPnl: floatPnl,
        },
      });
    }
  }

  // 更新账户市值
  const account = await getOrCreateSimAccount();
  const totalMarketValue = positions.reduce((sum, p) => {
    return sum + (p.currentPrice * p.quantity);
  }, 0);
  
  await prisma.account.update({
    where: { id: account.id },
    data: {
      marketValue: totalMarketValue,
      totalAsset: totalMarketValue + Number(account.available),
    },
  });

  console.log(`📊 持仓价格已更新, 总市值: $${totalMarketValue.toFixed(2)}`);
}
