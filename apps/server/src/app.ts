/**
 * @file app.ts
 * @author Claude Code
 * @date 2026-03-21
 * @description Express 应用创建与中间件配置
 */
import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import tradingRouter from './modules/trading.js';
import equityCurveRouter from './modules/equityCurve.js';
import signalsRouter from './modules/signals.js';
import riskRouter from './modules/risk.js';
import automationRouter from './modules/automation.js';
import strategyPerformanceRouter from './modules/strategyPerformance.js';
import simTradingRouter from './modules/simTrading.js';
import adminRouter from './modules/admin.js';
import secretsRouter from './modules/secrets.js';
import agentRouter from './modules/agent.js';
import strategyResearchRouter from './modules/strategyResearch.js';
import realtimeTradingRouter from './modules/realtimeTrading.js';

export function createApp(): Express {
  const app = express();

  // Security middleware
  app.use(helmet());

  // CORS
  app.use(cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  }));

  // Body parsing
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Logging
  if (env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
  } else {
    app.use(morgan('combined'));
  }

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // API routes
  app.use('/api/v1', tradingRouter);
  app.use('/api/v1', equityCurveRouter);
  app.use('/api/v1/signals', signalsRouter);
  app.use('/api/v1/risk', riskRouter);
  app.use('/api/v1/auto', automationRouter);
  app.use('/api/v1/strategies', strategyPerformanceRouter);
  app.use('/api/v1/sim', simTradingRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/secrets', secretsRouter);
  app.use('/api/v1/agent', agentRouter);
  app.use('/api/v1/strategy-research', strategyResearchRouter);
  app.use('/api/v1/realtime', realtimeTradingRouter);

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
