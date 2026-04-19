/**
 * @file index.ts
 * @description Agent 系统导出
 */

// 类型导出
export * from './types.js';

// 消息总线
export { messageBus } from './message-bus.js';

// GLM-5 客户端
export { glm5Client } from './glm5-client.js';

// Agent
export { strategyAgent, StrategyAgent } from './strategy-agent.js';
export { riskAgent, RiskAgent } from './risk-agent.js';
export { executionAgent, ExecutionAgent } from './execution-agent.js';

// Prompts
export * from './prompts.js';

/**
 * 初始化所有 Agent
 */
import { strategyAgent } from './strategy-agent.js';
import { riskAgent } from './risk-agent.js';
import { executionAgent } from './execution-agent.js';
import { messageBus } from './message-bus.js';

export async function initializeAgents(): Promise<void> {
  console.log('[AgentSystem] 初始化 Agent 系统...');
  
  // 确保所有 Agent 都已订阅消息总线
  console.log('[AgentSystem] Agent 订阅状态:');
  console.log(`  - Strategy Agent: ${strategyAgent.name}`);
  console.log(`  - Risk Agent: ${riskAgent.name}`);
  console.log(`  - Execution Agent: ${executionAgent.name}`);
  console.log(`  - Message Bus 订阅者: ${messageBus.getSubscriberCount()}`);
  
  console.log('[AgentSystem] Agent 系统初始化完成');
}

/**
 * 获取所有 Agent 状态
 */
export function getAllAgentStatus() {
  return {
    strategy: strategyAgent.getStatus(),
    risk: riskAgent.getStatus(),
    execution: executionAgent.getStatus(),
  };
}