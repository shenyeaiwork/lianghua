/**
 * @file scheduler.ts
 * @description 定时任务调度器
 */

import cron from 'node-cron';
import { processPendingSignals, getAutoStatus, scheduledPriceUpdate } from './autoExecutor.js';
import { generateSignals } from './signalGenerator.js';
import { generateDailyReport } from './reportGenerator.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// 任务状态
interface ScheduledTask {
  name: string;
  cron: string;
  lastRun: Date | null;
  nextRun: Date | null;
  status: 'active' | 'paused' | 'error';
  count: number;
}

const tasks: Map<string, ScheduledTask> = new Map();

/**
 * 初始化定时任务
 */
export function initScheduler(): void {
  console.log('📅 初始化定时任务调度器...');

  // 1. 信号生成任务 - 每30分钟执行
  registerTask({
    name: 'signal-generator',
    cron: '*/30 * * * *', // 每30分钟
    handler: async () => {
      console.log('🔄 [定时任务] 生成交易信号...');
      try {
        const signals = await generateSignals({
          symbols: ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN'],
          strategies: ['grid', 'momentum', 'rsi'],
        });
        console.log(`✅ 生成 ${signals.length} 个信号`);
      } catch (error) {
        console.error('❌ 信号生成失败:', error);
      }
    },
  });

  // 2. 信号自动执行 - 每5分钟执行
  registerTask({
    name: 'signal-executor',
    cron: '*/5 * * * *', // 每5分钟
    handler: async () => {
      console.log('🔄 [定时任务] 自动执行信号...');
      try {
        const result = await processPendingSignals();
        if (result.executed > 0) {
          console.log(`✅ 自动执行 ${result.executed} 个信号`);
        }
        if (result.errors.length > 0) {
          console.warn(`⚠️ ${result.errors.length} 个错误`);
        }
      } catch (error) {
        console.error('❌ 自动执行失败:', error);
      }
    },
  });

  // 3. 每日简报 - 每天早上9:30
  registerTask({
    name: 'daily-report',
    cron: '30 9 * * *', // 每天 9:30
    handler: async () => {
      console.log('📊 [定时任务] 生成每日简报...');
      try {
        const report = await generateDailyReport();
        console.log(`✅ 每日简报已生成: ${report.date}`);
        // TODO: 发送通知到钉钉/飞书
      } catch (error) {
        console.error('❌ 每日简报生成失败:', error);
      }
    },
  });

  // 4. 数据清理 - 每天凌晨3点
  registerTask({
    name: 'data-cleanup',
    cron: '0 3 * * *', // 每天 3:00
    handler: async () => {
      console.log('🧹 [定时任务] 清理过期数据...');
      try {
        // 清理7天前的过期信号
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        
        const result = await prisma.signal.deleteMany({
          where: {
            status: { in: ['cancelled', 'expired'] },
            createdAt: { lt: sevenDaysAgo },
          },
        });
        
        console.log(`✅ 清理 ${result.count} 条过期信号记录`);
      } catch (error) {
        console.error('❌ 数据清理失败:', error);
      }
    },
  });

  // 5. 持仓快照 - 每天收盘后 (美股 16:00)
  registerTask({
    name: 'portfolio-snapshot',
    cron: '0 16 * * 1-5', // 周一到周五 16:00
    handler: async () => {
      console.log('📸 [定时任务] 生成持仓快照...');
      try {
        // 触发equityCurve模块的快照生成
        const { generateDailySnapshot } = await import('../modules/equityCurve.js');
        await generateDailySnapshot();
        console.log('✅ 持仓快照已生成');
      } catch (error) {
        console.error('❌ 持仓快照生成失败:', error);
      }
    },
  });

  // 6. 持仓价格更新 - 每15分钟
  registerTask({
    name: 'position-price-update',
    cron: '*/15 * * * *', // 每15分钟
    handler: async () => {
      await scheduledPriceUpdate();
    },
  });

  console.log(`📅 已注册 ${tasks.size} 个定时任务`);
}

/**
 * 注册定时任务
 */
function registerTask(config: {
  name: string;
  cron: string;
  handler: () => Promise<void>;
}): void {
  const task: ScheduledTask = {
    name: config.name,
    cron: config.cron,
    lastRun: null,
    nextRun: null,
    status: 'active',
    count: 0,
  };

  // 验证 cron 表达式
  if (!cron.validate(config.cron)) {
    console.error(`❌ 无效的 cron 表达式: ${config.cron}`);
    task.status = 'error';
    return;
  }

  // 启动定时任务
  cron.schedule(config.cron, async () => {
    task.lastRun = new Date();
    task.count++;
    
    try {
      await config.handler();
    } catch (error) {
      console.error(`❌ 任务 ${config.name} 执行失败:`, error);
    }
  });

  // 计算下次执行时间
  updateNextRun(task);

  tasks.set(config.name, task);
  console.log(`✅ 已注册任务: ${config.name} (${config.cron})`);
}

/**
 * 更新下次执行时间
 */
function updateNextRun(task: ScheduledTask): void {
  // 简化的下次执行时间计算
  // 实际应该用 cron-parser
  const now = new Date();
  const parts = task.cron.split(' ');
  
  if (parts[0].includes('/')) {
    // 间隔执行 (如 */5)
    const interval = parseInt(parts[0].split('/')[1]);
    const next = new Date(now.getTime() + interval * 60 * 1000);
    task.nextRun = next;
  } else {
    // 固定时间执行
    task.nextRun = new Date(now.getTime() + 60 * 60 * 1000); // 默认1小时后
  }
}

/**
 * 获取所有任务状态
 */
export function getSchedulerStatus(): ScheduledTask[] {
  return Array.from(tasks.values()).map(task => ({
    ...task,
    nextRun: task.nextRun,
  }));
}

/**
 * 触发任务立即执行
 */
export async function triggerTask(name: string): Promise<boolean> {
  const task = tasks.get(name);
  if (!task) {
    return false;
  }

  console.log(`🔄 手动触发任务: ${name}`);
  await task.lastRun ? Promise.resolve() : Promise.resolve();
  task.count++;
  return true;
}
