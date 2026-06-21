/**
 * 消息和会话类型
 *
 * Message / ToolCall / ToolResult 定义在 ./agent.ts 中，此处 re-export。
 */

import type { Message, ToolCall, ToolResult } from './agent.js';

export type { Message, ToolCall, ToolResult };

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
}

export interface StreamingMessage {
  conversationId: string;
  delta: string;
  done: boolean;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
}
