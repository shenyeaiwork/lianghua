/**
 * @file server.ts
 * @author Claude Code
 * @date 2026-03-21
 * @description 服务启动入口、数据库/Redis 初始化、优雅关闭
 */
import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/database.js';
import { getRedisClient, closeRedis } from './config/redis.js';
import { initScheduler } from './services/scheduler.js';

async function main() {
  const app = createApp();

  // Test database connection
  try {
    await prisma.$connect();
    console.log('✅ Database connected');
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    process.exit(1);
  }

  // Test Redis connection
  try {
    await getRedisClient();
    console.log('✅ Redis connected');
  } catch (error) {
    console.error('⚠️ Redis connection failed:', error);
  }

  // Initialize scheduler
  try {
    initScheduler();
  } catch (error) {
    console.error('⚠️ Scheduler init failed:', error);
  }

  // Start server
  const server = app.listen(env.PORT, () => {
    console.log(`🚀 Server running on http://localhost:${env.PORT}`);
    console.log(`📊 Environment: ${env.NODE_ENV}`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\n🛑 Shutting down...');
    
    server.close(async () => {
      console.log('✅ HTTP server closed');
      
      try {
        await prisma.$disconnect();
        console.log('✅ Database disconnected');
      } catch (error) {
        console.error('❌ Database disconnect error:', error);
      }

      try {
        await closeRedis();
        console.log('✅ Redis disconnected');
      } catch (error) {
        console.error('❌ Redis disconnect error:', error);
      }

      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((error) => {
  console.error('❌ Server startup failed:', error);
  process.exit(1);
});
