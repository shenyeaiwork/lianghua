/**
 * @file message-bus.ts
 * @description Agent 消息总线 - 实现 Agent 间通信
 */

import { EventEmitter } from 'events';
import { Message, EventType } from './types.js';

type MessageHandler = (message: Message) => void;

class MessageBus extends EventEmitter {
  private handlers: Map<string, Set<MessageHandler>> = new Map();
  private messageQueue: Message[] = [];
  private processing: boolean = false;

  constructor() {
    super();
    this.setMaxListeners(100);
  }

  /**
   * 订阅消息
   */
  subscribe(agentName: string, handler: MessageHandler): void {
    if (!this.handlers.has(agentName)) {
      this.handlers.set(agentName, new Set());
    }
    this.handlers.get(agentName)!.add(handler);
  }

  /**
   * 取消订阅
   */
  unsubscribe(agentName: string, handler?: MessageHandler): void {
    if (!this.handlers.has(agentName)) return;
    
    if (handler) {
      this.handlers.get(agentName)!.delete(handler);
    } else {
      this.handlers.delete(agentName);
    }
  }

  /**
   * 发布消息
   */
  async publish(message: Message): Promise<void> {
    // 添加到队列
    this.messageQueue.push(message);
    
    // 异步处理队列
    if (!this.processing) {
      this.processQueue();
    }
  }

  /**
   * 发送消息给指定 Agent
   */
  async sendTo(target: string, message: Message): Promise<void> {
    message.target = target;
    await this.publish(message);
  }

  /**
   * 广播消息给所有 Agent
   */
  async broadcast(message: Message): Promise<void> {
    message.target = 'all';
    await this.publish(message);
  }

  /**
   * 处理消息队列
   */
  private async processQueue(): Promise<void> {
    this.processing = true;
    
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift()!;
      await this.deliverMessage(message);
    }
    
    this.processing = false;
  }

  /**
   * 投递消息给 Handler
   */
  private async deliverMessage(message: Message): Promise<void> {
    const { target, source, type } = message;
    
    // 发送给目标 Agent
    if (target !== 'all') {
      const handlers = this.handlers.get(target);
      if (handlers) {
        for (const handler of Array.from(handlers)) {
          try {
            await handler(message);
          } catch (error) {
            console.error(`[MessageBus] Handler error for ${target}:`, error);
          }
        }
      }
    }
    
    // 广播给所有订阅者（排除发送者）
    for (const [agentName, handlers] of Array.from(this.handlers.entries())) {
      if (agentName !== source) {
        for (const handler of Array.from(handlers)) {
          try {
            await handler(message);
          } catch (error) {
            console.error(`[MessageBus] Broadcast error for ${agentName}:`, error);
          }
        }
      }
    }
    
    // 触发事件
    this.emit(type, message);
  }

  /**
   * 获取活跃订阅者数量
   */
  getSubscriberCount(): number {
    let count = 0;
    for (const handlers of Array.from(this.handlers.values())) {
      count += handlers.size;
    }
    return count;
  }

  /**
   * 清空队列
   */
  clearQueue(): void {
    this.messageQueue = [];
  }
}

// 导出单例
export const messageBus = new MessageBus();
export default messageBus;