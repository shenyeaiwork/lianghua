/**
 * 生成历史快照数据
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const baseDate = new Date('2026-02-20');
  let totalAsset = 100000;
  
  for (let i = 0; i < 30; i++) {
    const date = new Date(baseDate);
    date.setDate(date.getDate() + i);
    date.setHours(0, 0, 0, 0);
    
    const change = (Math.random() - 0.4) * 5000;
    totalAsset += change;
    
    await prisma.portfolioSnapshot.upsert({
      where: { accountId_date: { accountId: 'default', date } },
      create: {
        accountId: 'default',
        date,
        totalAsset,
        marketValue: totalAsset * 0.6,
        balance: totalAsset * 0.4,
        dayReturn: change,
        dayReturnPct: (change / totalAsset) * 100,
        totalReturn: totalAsset - 100000,
        totalReturnPct: ((totalAsset - 100000) / 100000) * 100,
        positions: []
      },
      update: {}
    });
  }
  console.log('Done generating snapshots');
}

main();
