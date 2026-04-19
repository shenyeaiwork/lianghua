/**
 * @file tradingMode.ts
 * @description 交易模式切换服务
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export type TradingMode = 'sim' | 'live';

const MODE_CONFIG_KEY = 'trading_mode';

/**
 * 获取当前交易模式
 */
export async function getTradingMode(): Promise<TradingMode> {
  try {
    const config = await prisma.configs.findUnique({
      where: { key: MODE_CONFIG_KEY },
    });
    const value = config?.value as string;
    return (value === 'live' ? 'live' : 'sim') as TradingMode;
  } catch {
    return 'sim'; // 默认模拟交易
  }
}

/**
 * 设置交易模式
 */
export async function setTradingMode(mode: TradingMode): Promise<void> {
  await prisma.configs.upsert({
    where: { key: MODE_CONFIG_KEY },
    update: { value: JSON.stringify(mode) },
    create: {
      id: `mode_${Date.now()}`,
      key: MODE_CONFIG_KEY,
      value: JSON.stringify(mode),
      remark: '交易模式: sim=模拟交易, live=实盘交易',
      updatedAt: new Date(),
    },
  });
  console.log(`🔄 交易模式切换为: ${mode === 'sim' ? '模拟交易' : '实盘交易'}`);
}
