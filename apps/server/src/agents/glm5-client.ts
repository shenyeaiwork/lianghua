/**
 * @file glm5-client.ts
 * @description GLM-5 大模型客户端
 */

interface GLMResponse {
  id: string;
  choices: {
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

class GLM5Client {
  private apiKey: string;
  private baseUrl: string = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
  private model: string = 'glm-5';

  constructor(apiKey?: string) {
    // 优先使用传入的 key，其次环境变量，最后默认 key
    this.apiKey = apiKey || process.env.GLM_API_KEY || '3ae775c2b41345309b6f893fff8aa8e2.ek0XCDE3cefcmyxt';
  }

  /**
   * 聊天请求
   */
  async chat(
    systemPrompt: string,
    userMessage: string,
    options: {
      temperature?: number;
      maxTokens?: number;
    } = {}
  ): Promise<string> {
    const { temperature = 0.7, maxTokens = 2048 } = options;

    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
          temperature,
          max_tokens: maxTokens,
        }),
      });

      if (!response.ok) {
        throw new Error(`GLM API error: ${response.status}`);
      }

      const data: GLMResponse = await response.json();
      return data.choices[0]?.message?.content || '';
    } catch (error) {
      console.error('[GLM5Client] Chat error:', error);
      throw error;
    }
  }

  /**
   * 结构化输出（JSON）
   */
  async structuredOutput<T = any>(
    systemPrompt: string,
    userMessage: string,
    options: {
      temperature?: number;
      maxTokens?: number;
    } = {}
  ): Promise<T> {
    const { temperature = 0.3, maxTokens = 2048 } = options;

    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt + '\n\n请以JSON格式输出结果。' },
            { role: 'user', content: userMessage },
          ],
          temperature,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
        }),
      });

      if (!response.ok) {
        throw new Error(`GLM API error: ${response.status}`);
      }

      const data: GLMResponse = await response.json();
      const content = data.choices[0]?.message?.content || '{}';
      return JSON.parse(content);
    } catch (error) {
      console.error('[GLM5Client] Structured output error:', error);
      throw error;
    }
  }

  /**
   * 检查 API 是否可用
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.chat('你是一个助手，请回复"OK"。', '请回复OK');
      return true;
    } catch {
      return false;
    }
  }
}

// 导出单例
export const glm5Client = new GLM5Client();
export default glm5Client;
