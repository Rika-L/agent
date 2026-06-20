/**
 * 核心 Agent 类型
 */

export interface AgentConfig {
  model: string;
  provider: string;
  maxTokens: number;
  systemPrompt: string;
  temperature?: number;
}

export interface AgentState {
  sessionId: string;
  messages: Message[];
  tokenBudget: TokenBudget;
  config: AgentConfig;
  turnCount: number;
  metadata: Record<string, unknown>;
}

export interface TokenBudget {
  maxInputTokens: number;
  maxOutputTokens: number;
  consumedInput: number;
  consumedOutput: number;
}

export type AgentEvent =
  | { type: 'text_delta'; content: string }
  | { type: 'tool_use'; toolCall: ToolCall }
  | { type: 'tool_result'; toolCallId: string; result: ToolResult }
  | { type: 'error'; message: string }
  | { type: 'done'; content: string };

export type AgentTerminal =
  | { reason: 'completed'; content: string }
  | { reason: 'max_turns'; turns: number }
  | { reason: 'token_budget'; consumed: number }
  | { reason: 'user_abort' }
  | { reason: 'error'; error: Error };

export type StopCondition = AgentTerminal['reason'];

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
