/**
 * @file env.ts
 * @author Claude Code
 * @date 2026-03-21
 * @description 环境变量校验与类型定义
 */
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3002),
  
  // Database
  DATABASE_URL: z.string().default('postgresql://lianghua:lianghua_pass_2026@localhost:5433/lianghua'),
  
  // Redis
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  
  // LongBridge
  LONGBRIDGE_APP_KEY: z.string().optional(),
  LONGBRIDGE_APP_SECRET: z.string().optional(),
  LONGBRIDGE_TOKEN: z.string().optional(),
  
  // JWT
  JWT_SECRET: z.string().default('dev-secret-change-in-production'),
  
  // Frontend URL for CORS
  FRONTEND_URL: z.string().default('http://localhost:5173'),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('Environment validation failed:', error.errors);
    }
    throw error;
  }
}

export const env = loadEnv();
