/**
 * @file automation.ts
 * @description 自动化任务 API 路由
 */
import { Router, Request, Response } from 'express';
import { processPendingSignals, getAutoStatus, DEFAULT_CONFIG } from '../services/autoExecutor.js';
import { getSchedulerStatus, triggerTask } from '../services/scheduler.js';
import { generateDailyReport, getRecentReports, formatReportAsMarkdown } from '../services/reportGenerator.js';

const router = Router();

/**
 * GET /api/v1/auto/status
 * 获取自动化状态
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const [autoStatus, schedulerStatus] = await Promise.all([
      getAutoStatus(),
      Promise.resolve(getSchedulerStatus()),
    ]);

    res.json({
      code: 0,
      data: {
        autoExecute: autoStatus,
        scheduler: schedulerStatus,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/auto/execute
 * 手动触发信号执行
 */
router.post('/execute', async (req: Request, res: Response) => {
  try {
    const result = await processPendingSignals(DEFAULT_CONFIG);

    res.json({
      code: 0,
      data: result,
      message: `处理 ${result.processed} 个信号，执行 ${result.executed} 个`,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/auto/generate
 * 手动触发信号生成
 */
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { generateSignals } = await import('../services/signalGenerator.js');
    const { symbols, strategies } = req.body;
    
    const signals = await generateSignals({
      symbols: symbols || ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN'],
      strategies: strategies || ['grid', 'momentum', 'rsi'],
    });

    res.json({
      code: 0,
      data: signals,
      message: `生成 ${signals.length} 个信号`,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/auto/report
 * 获取每日简报
 */
router.get('/report', async (req: Request, res: Response) => {
  try {
    const { days } = req.query;
    const reports = await getRecentReports(days ? parseInt(days as string) : 7);

    res.json({
      code: 0,
      data: reports,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/auto/report/generate
 * 生成今日简报
 */
router.post('/report/generate', async (req: Request, res: Response) => {
  try {
    const report = await generateDailyReport();

    res.json({
      code: 0,
      data: report,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/auto/report/today
 * 获取今日简报（Markdown格式）
 */
router.get('/report/today', async (req: Request, res: Response) => {
  try {
    const report = await generateDailyReport();
    const markdown = formatReportAsMarkdown(report);

    res.json({
      code: 0,
      data: {
        report,
        markdown,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/auto/trigger/:taskName
 * 触发指定任务
 */
router.post('/trigger/:taskName', async (req: Request, res: Response) => {
  try {
    const { taskName } = req.params;
    const success = await triggerTask(taskName);

    if (!success) {
      return res.status(404).json({
        code: 1,
        message: `任务 ${taskName} 不存在`,
      });
    }

    res.json({
      code: 0,
      message: `任务 ${taskName} 已触发`,
    });
  } catch (error: any) {
    res.status(500).json({
      code: 1,
      message: error.message,
    });
  }
});

export default router;
