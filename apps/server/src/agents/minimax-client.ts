/**
 * @file minimax-client.ts
 * @description Minimax 大模型客户端 (备选)
 */

interface MinimaxResponse {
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

class MinimaxClient {
  private apiKey: string;
  private baseUrl: string = 'https://api.minimax.chat/v';
  private model: string = 'MiniMax-Text-01';

  constructor(apiKey?: string) {
    // 使用环境变量或默认key
    this.apiKey = apiKey || process.env.MINIMAX_API_KEY || '';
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

    if (!this.apiKey) {
      throw new Error('MINIMAX_API_KEY not configured');
    }

    try {
      const response = await fetch(`${this.baseUrl}/text/chatcompletion_v2`, {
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
        throw new Error(`Minimax API error: ${response.status}`);
      }

      const data: MinimaxResponse = await response.json();
      return data.choices[0]?.message?.content || '';
    } catch (error) {
      console.error('[MinimaxClient] Chat error:', error);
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
      const content = await this.chat(
        systemPrompt + '\n\n请以JSON格式输出结果。',
        userMessage,
        { temperature, maxTokens }
      );
      return JSON.parse(content);
    } catch (error) {
      console.error('[MinimaxClient] Structured output error:', error);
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
export const minimaxClient = new MinimaxClient();
export default minimaxClient;
