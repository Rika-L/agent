import type { Tool } from './types/tool.js';
import type { ToolResult, ToolCall, Message, AgentEvent, AgentTerminal } from './types/agent.js';

export function createMockTool(overrides: Partial<Tool> = {}): Tool {
  return {
    name: 'mock_tool',
    description: 'Mock tool for testing',
    parameters: { safeParse: () => ({ success: true, data: {} }) } as any,
    isReadOnly: true,
    isConcurrencySafe: true,
    execute: async () => 'mock result',
    ...overrides,
  };
}

export function createMockMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 'msg_1',
    role: 'user',
    content: 'test message',
    createdAt: new Date(),
    ...overrides,
  };
}

export function createToolCall(overrides: Partial<ToolCall> = {}): ToolCall {
  return {
    id: 'call_1',
    name: 'test_tool',
    input: {},
    ...overrides,
  };
}
