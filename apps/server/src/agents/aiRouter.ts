/**
 * @file aiRouter.ts
 * @description AI 路由 - GLM 为主，Minimax 为备选
 */

import { glm5Client } from './glm5-client.js';
import { minimaxClient } from './minimax-client.js';

export interface AIResponse<T = any> {
  data?: T;
  error?: string;
  source: 'glm' | 'minimax' | 'none';
}

/**
 * 通用 AI 请求，带自动切换
 */
export async function aiRequest<T = any>(
  systemPrompt: string,
  userMessage: string,
  options?: {
    temperature?: number;
    maxTokens?: number;
  }
): Promise<AIResponse<T>> {

  // 先尝试 GLM
  try {
    const result = await glm5Client.structuredOutput<T>(systemPrompt, userMessage, options);
    return { data: result, source: 'glm' };
  } catch (glmError: any) {
    // 检查是否是 429 限速错误
    const isRateLimit = glmError?.message?.includes('429') || 
                        glmError?.message?.includes('rate') ||
                        glmError?.message?.includes('限流') ||
                        glmError?.message?.includes('Rate limit');

    if (isRateLimit) {
      console.log('[AIRouter] GLM 限速，切换到 Minimax...');
    } else {
      // 其他错误，直接返回失败
      return { error: glmError?.message, source: 'none' };
    }

    // 尝试 Minimax
    try {
      const result = await minimaxClient.structuredOutput<T>(systemPrompt, userMessage, options);
      return { data: result, source: 'minimax' };
    } catch (minimaxError: any) {
      console.error('[AIRouter] Minimax 也失败了:', minimaxError?.message);
      return { error: minimaxError?.message, source: 'none' };
    }
  }
}

/**
 * 导出客户端供直接调用
 */
export { glm5Client, minimaxClient };
