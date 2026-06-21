/**
 * Anthropic Provider 单元测试
 *
 * 测试策略：
 * - 使用 vitest mock 模拟 @ai-sdk/anthropic 和 ai 模块
 * - 验证 provider 创建、文本生成、工具调用、错误处理
 * - 验证消息映射（system/user/assistant/tool 角色）
 * - 验证 finishReason 映射
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';
import { z } from 'zod';
import type { Message, Tool } from '@rika-agent/shared';
import type { ProviderConfig } from '../types.js';

// --- Mocks ---

const mockStreamText: Mock = vi.fn();
const mockTool: Mock = vi.fn((opts: unknown) => opts);
const mockCreateAnthropic: Mock = vi.fn();

// Mock the AI SDK modules before imports
vi.mock('@ai-sdk/anthropic', () => ({
  createAnthropic: (...args: unknown[]) => (mockCreateAnthropic as (...a: unknown[]) => unknown)(...args),
}));

vi.mock('ai', () => ({
  streamText: (...args: unknown[]) => (mockStreamText as (...a: unknown[]) => unknown)(...args),
  tool: (...args: unknown[]) => (mockTool as (...a: unknown[]) => unknown)(...args),
}));

// Import after mocks are set up
const { createAnthropicProvider } = await import('../anthropic.js');

// --- Helpers ---

const defaultConfig: ProviderConfig = {
  apiKey: 'sk-test-anthropic-key',
  model: 'claude-sonnet-4-20250514',
  temperature: 0.7,
  maxTokens: 2048,
};

const defaultMessage: Message = {
  id: 'msg-1',
  role: 'user',
  content: 'Hello, Claude!',
  createdAt: new Date('2026-01-01'),
};

function makeStreamTextResult(overrides: Partial<{
  text: string;
    toolCalls: Array<{
      toolCallId: string;
      toolName: string;
      input: Record<string, unknown>;
    }>;
  finishReason: string;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
}> = {}) {
  return {
    text: Promise.resolve(overrides.text ?? 'Hello!'),
    toolCalls: Promise.resolve(
      overrides.toolCalls?.map((tc) => ({
        type: 'tool-call' as const,
        toolCallId: tc.toolCallId,
        toolName: tc.toolName,
        input: tc.input,
      })) ?? [],
    ),
    finishReason: Promise.resolve(overrides.finishReason ?? 'stop'),
    usage: Promise.resolve(
      overrides.usage ?? { promptTokens: 5, completionTokens: 10, totalTokens: 15 },
    ),
  };
}

// --- Tests ---

describe('Anthropic Provider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default mock: createAnthropic returns a function that returns a model
    mockCreateAnthropic.mockReturnValue(
      (modelId: string) => ({ modelId }),
    );
  });

  describe('createAnthropicProvider()', () => {
    it('should create a provider with generate function', () => {
      const provider = createAnthropicProvider();
      expect(provider).toBeDefined();
      expect(typeof provider.generate).toBe('function');
    });
  });

  describe('generate() - text only', () => {
    it('should return text content when no tools are called', async () => {
      mockStreamText.mockReturnValue(
        makeStreamTextResult({ text: 'Hello! How can I help you?' }),
      );

      const provider = createAnthropicProvider();
      const result = await provider.generate(
        [defaultMessage],
        [],
        defaultConfig,
      );

      expect(result.content).toBe('Hello! How can I help you?');
      expect(result.toolCalls).toBeUndefined();
      expect(result.finishReason).toBe('stop');
    });

    it('should pass config to createAnthropic', async () => {
      mockStreamText.mockReturnValue(makeStreamTextResult());

      const provider = createAnthropicProvider();
      await provider.generate([defaultMessage], [], defaultConfig);

      expect(mockCreateAnthropic).toHaveBeenCalledWith({
        apiKey: 'sk-test-anthropic-key',
        baseURL: undefined,
      });
    });

    it('should pass baseUrl when provided', async () => {
      mockStreamText.mockReturnValue(makeStreamTextResult());

      const provider = createAnthropicProvider();
      await provider.generate(
        [defaultMessage],
        [],
        { ...defaultConfig, baseUrl: 'https://custom.anthropic.com' },
      );

      expect(mockCreateAnthropic).toHaveBeenCalledWith({
        apiKey: 'sk-test-anthropic-key',
        baseURL: 'https://custom.anthropic.com',
      });
    });

    it('should pass model, temperature, and maxTokens to streamText', async () => {
      mockStreamText.mockReturnValue(makeStreamTextResult());

      const provider = createAnthropicProvider();
      await provider.generate([defaultMessage], [], defaultConfig);

      const callArgs = mockStreamText.mock.calls[0]![0];
      expect(callArgs.model).toBeDefined();
      expect(callArgs.temperature).toBe(0.7);
      expect(callArgs.maxOutputTokens).toBe(2048);
    });

    it('should use defaults for optional config values', async () => {
      mockStreamText.mockReturnValue(makeStreamTextResult());

      const provider = createAnthropicProvider();
      await provider.generate(
        [defaultMessage],
        [],
        { apiKey: 'sk-key', model: 'claude-3-haiku' },
      );

      const callArgs = mockStreamText.mock.calls[0]![0];
      expect(callArgs.temperature).toBe(0);
      expect(callArgs.maxOutputTokens).toBe(4096);
    });
  });

  describe('generate() - with tools', () => {
    it('should return tool calls when model calls tools', async () => {
      mockStreamText.mockReturnValue(
        makeStreamTextResult({
          text: '',
          toolCalls: [
            {
              toolCallId: 'call-1',
              toolName: 'get_weather',
              input: { city: 'Tokyo' },
            },
          ],
          finishReason: 'tool-calls',
        }),
      );

      const tools: Tool[] = [
        {
          name: 'get_weather',
          description: 'Get weather for a city',
          parameters: z.object({ city: z.string() }),
          isReadOnly: true,
          isConcurrencySafe: true,
          async execute(input: { city: string }) {
            return `Weather for ${input.city}`;
          },
        },
      ];

      const provider = createAnthropicProvider();
      const result = await provider.generate(
        [defaultMessage],
        tools,
        defaultConfig,
      );

      expect(result.content).toBe('');
      expect(result.toolCalls).toBeDefined();
      expect(result.toolCalls).toHaveLength(1);
      expect(result.toolCalls![0]).toEqual({
        id: 'call-1',
        name: 'get_weather',
        input: { city: 'Tokyo' },
      });
      expect(result.finishReason).toBe('tool_use');
    });

    it('should convert tools to AI SDK tool format', async () => {
      mockStreamText.mockReturnValue(makeStreamTextResult());

      const tools: Tool[] = [
        {
          name: 'get_weather',
          description: 'Get weather for a city',
          parameters: z.object({ city: z.string() }),
          isReadOnly: true,
          isConcurrencySafe: true,
          async execute() { return ''; },
        },
      ];

      const provider = createAnthropicProvider();
      await provider.generate([defaultMessage], tools, defaultConfig);

      // Verify tools were converted
      const callArgs = mockStreamText.mock.calls[0]![0];
      expect(callArgs.tools).toBeDefined();
      expect(callArgs.tools.get_weather).toBeDefined();
    });

    it('should handle multiple tool calls', async () => {
      mockStreamText.mockReturnValue(
        makeStreamTextResult({
          text: 'Let me look that up.',
          toolCalls: [
            {
              toolCallId: 'call-1',
              toolName: 'search_web',
              input: { query: 'weather Tokyo' },
            },
            {
              toolCallId: 'call-2',
              toolName: 'get_time',
              input: { timezone: 'Asia/Tokyo' },
            },
          ],
          finishReason: 'tool-calls',
        }),
      );

      const tools: Tool[] = [
        {
          name: 'search_web',
          description: 'Search the web',
          parameters: z.object({ query: z.string() }),
          isReadOnly: true,
          isConcurrencySafe: true,
          async execute() { return ''; },
        },
        {
          name: 'get_time',
          description: 'Get current time',
          parameters: z.object({ timezone: z.string() }),
          isReadOnly: true,
          isConcurrencySafe: true,
          async execute() { return ''; },
        },
      ];

      const provider = createAnthropicProvider();
      const result = await provider.generate(
        [defaultMessage],
        tools,
        defaultConfig,
      );

      expect(result.toolCalls).toHaveLength(2);
      expect(result.toolCalls![0]!.name).toBe('search_web');
      expect(result.toolCalls![1]!.name).toBe('get_time');
      expect(result.finishReason).toBe('tool_use');
    });

    it('should omit tools key when no tools provided', async () => {
      mockStreamText.mockReturnValue(makeStreamTextResult());

      const provider = createAnthropicProvider();
      await provider.generate([defaultMessage], [], defaultConfig);

      const callArgs = mockStreamText.mock.calls[0]![0];
      expect(callArgs.tools).toBeUndefined();
    });
  });

  describe('generate() - message conversion', () => {
    it('should extract system message as system parameter', async () => {
      mockStreamText.mockReturnValue(makeStreamTextResult());

      const messages: Message[] = [
        {
          id: 'sys-1',
          role: 'system',
          content: 'You are a helpful assistant.',
          createdAt: new Date('2026-01-01'),
        },
        {
          id: 'usr-1',
          role: 'user',
          content: 'Hi!',
          createdAt: new Date('2026-01-01'),
        },
      ];

      const provider = createAnthropicProvider();
      await provider.generate(messages, [], defaultConfig);

      const callArgs = mockStreamText.mock.calls[0]![0];
      expect(callArgs.system).toBe('You are a helpful assistant.');
      // System messages should not appear in the messages array
      const messageRoles = callArgs.messages.map(
        (m: { role: string }) => m.role,
      );
      expect(messageRoles).not.toContain('system');
      expect(messageRoles).toEqual(['user']);
    });

    it('should convert assistant messages with tool calls', async () => {
      mockStreamText.mockReturnValue(makeStreamTextResult());

      const messages: Message[] = [
        {
          id: 'usr-1',
          role: 'user',
          content: 'What is the weather?',
          createdAt: new Date('2026-01-01'),
        },
        {
          id: 'asst-1',
          role: 'assistant',
          content: 'Let me check.',
          toolCalls: [
            {
              id: 'tc-1',
              name: 'get_weather',
              input: { city: 'Tokyo' },
            },
          ],
          createdAt: new Date('2026-01-01'),
        },
      ];

      const provider = createAnthropicProvider();
      await provider.generate(messages, [], defaultConfig);

      const callArgs = mockStreamText.mock.calls[0]![0];
      const assistantMsg = callArgs.messages[1]!;
      expect(assistantMsg.role).toBe('assistant');
    });

    it('should convert tool result messages', async () => {
      mockStreamText.mockReturnValue(makeStreamTextResult());

      const messages: Message[] = [
        {
          id: 'usr-1',
          role: 'user',
          content: 'What is the weather?',
          createdAt: new Date('2026-01-01'),
        },
        {
          id: 'asst-1',
          role: 'assistant',
          content: '',
          toolCalls: [
            {
              id: 'tc-1',
              name: 'get_weather',
              input: { city: 'Tokyo' },
            },
          ],
          createdAt: new Date('2026-01-01'),
        },
        {
          id: 'tool-1',
          role: 'tool',
          content: 'Sunny, 25°C',
          toolCalls: [{ id: 'tc-1', name: 'get_weather', input: { city: 'Tokyo' } }],
          toolResult: {
            output: 'Sunny, 25°C',
            isError: false,
            durationMs: 100,
          },
          createdAt: new Date('2026-01-01'),
        },
      ];

      const provider = createAnthropicProvider();
      await provider.generate(messages, [], defaultConfig);

      const callArgs = mockStreamText.mock.calls[0]![0];
      const toolMsg = callArgs.messages[2]!;
      expect(toolMsg.role).toBe('tool');
    });
  });

  describe('generate() - finish reason', () => {
    it.each([
      ['stop', 'stop'],
      ['length', 'stop'],
      ['tool-calls', 'tool_use'],
      ['error', 'error'],
      ['content-filter', 'error'],
      ['other', 'stop'],
    ])('should map finish reason "%s" to "%s"', async (input, expected) => {
      mockStreamText.mockReturnValue(
        makeStreamTextResult({ finishReason: input }),
      );

      const provider = createAnthropicProvider();
      const result = await provider.generate(
        [defaultMessage],
        [],
        defaultConfig,
      );
      expect(result.finishReason).toBe(expected);
    });
  });

  describe('generate() - token usage', () => {
    it('should extract token usage from response', async () => {
      mockStreamText.mockReturnValue(
        makeStreamTextResult({
          text: 'Hello!',
          usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
        }),
      );

      const provider = createAnthropicProvider();
      const result = await provider.generate(
        [defaultMessage],
        [],
        defaultConfig,
      );

      expect(result.usage).toBeDefined();
      expect(result.usage!.promptTokens).toBe(10);
      expect(result.usage!.completionTokens).toBe(20);
    });
  });

  describe('generate() - error handling', () => {
    it('should throw when streamText fails', async () => {
      mockStreamText.mockImplementation(() => {
        throw new Error('API connection failed');
      });

      const provider = createAnthropicProvider();
      await expect(
        provider.generate([defaultMessage], [], defaultConfig),
      ).rejects.toThrow('API connection failed');
    });
  });
});
