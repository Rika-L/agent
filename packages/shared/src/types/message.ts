/**
 * 消息和会话类型
 */

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolCalls?: ToolCall[];
  toolResult?: ToolResult;
  createdAt: Date;
}

export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResult {
  output: unknown;
  isError: boolean;
  durationMs: number;
}

export interface StreamingMessage {
  conversationId: string;
  delta: string;
  done: boolean;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
}
