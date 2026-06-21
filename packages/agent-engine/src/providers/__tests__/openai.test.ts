import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';
import { z } from 'zod';
import type { Message, Tool } from '@rika-agent/shared';
import type { ProviderConfig } from '../types.js';

// Mock AI SDK modules
vi.mock('@ai-sdk/openai', () => ({
  createOpenAI: vi.fn(),
}));

vi.mock('ai', () => ({
  streamText: vi.fn(),
  tool: vi.fn(<T>(config: T) => config),
}));

import { createOpenAIProvider } from '../openai.js';
import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';

function makeMessage(
  role: Message['role'],
  content: string,
): Message {
  return {
    id: `msg_${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    createdAt: new Date(),
  };
}

describe('OpenAIProvider', () => {
  const mockConfig: ProviderConfig = {
    apiKey: 'test-key',
    model: 'gpt-4o',
    baseUrl: 'https://api.openai.com/v1',
    temperature: 0.7,
    maxTokens: 1024,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should create an LLMProvider with a generate method', () => {
    const provider = createOpenAIProvider();

    expect(provider).toBeDefined();
    expect(typeof provider.generate).toBe('function');
  });

  it('should create OpenAI with correct config', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockStreamResult = {
      text: Promise.resolve('Hello!'),
      toolCalls: Promise.resolve([]),
      finishReason: Promise.resolve('stop' as const),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    await provider.generate([], [], mockConfig);

    expect(createOpenAI).toHaveBeenCalledWith({
      apiKey: 'test-key',
      baseURL: 'https://api.openai.com/v1',
    });
    expect(mockModel).toHaveBeenCalledWith('gpt-4o');
  });

  it('should work without optional baseUrl', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockStreamResult = {
      text: Promise.resolve('Hello!'),
      toolCalls: Promise.resolve([]),
      finishReason: Promise.resolve('stop' as const),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    const configWithoutBase: ProviderConfig = {
      apiKey: 'test-key',
      model: 'gpt-4o',
    };
    await provider.generate([], [], configWithoutBase);

    expect(createOpenAI).toHaveBeenCalledWith({
      apiKey: 'test-key',
    });
  });

  it('should map messages to AI SDK format', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockStreamResult = {
      text: Promise.resolve('Reply'),
      toolCalls: Promise.resolve([]),
      finishReason: Promise.resolve('stop' as const),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    const messages = [
      makeMessage('system', 'You are helpful.'),
      makeMessage('user', 'Hi!'),
      makeMessage('assistant', 'Hello!'),
    ];

    await provider.generate(messages, [], mockConfig);

    expect(streamText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: 'You are helpful.',
        messages: [
          { role: 'user', content: 'Hi!' },
          { role: 'assistant', content: 'Hello!' },
        ],
      }),
    );
  });

  it('should pass model and generation config to streamText', async () => {
    const mockModel = vi.fn(() => 'gpt-4o-instance');
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockStreamResult = {
      text: Promise.resolve('Hello!'),
      toolCalls: Promise.resolve([]),
      finishReason: Promise.resolve('stop' as const),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    await provider.generate([], [], mockConfig);

    expect(streamText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gpt-4o-instance',
        temperature: 0.7,
        maxOutputTokens: 1024,
      }),
    );
  });

  it('should return text content on stop finish reason', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockStreamResult = {
      text: Promise.resolve('Hello world!'),
      toolCalls: Promise.resolve([]),
      finishReason: Promise.resolve('stop' as const),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    const result = await provider.generate([], [], mockConfig);

    expect(result.content).toBe('Hello world!');
    expect(result.finishReason).toBe('stop');
    expect(result.toolCalls).toBeUndefined();
  });

  it('should map tool-calls finish reason to tool_use LLMResponse', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockToolCalls = [
      {
        type: 'tool-call' as const,
        toolCallId: 'call_1',
        toolName: 'get_weather',
        input: { location: 'Tokyo' },
      },
    ];

    const mockStreamResult = {
      text: Promise.resolve(''),
      toolCalls: Promise.resolve(mockToolCalls),
      finishReason: Promise.resolve('tool-calls' as const),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    const result = await provider.generate([], [], mockConfig);

    expect(result.finishReason).toBe('tool_use');
    expect(result.toolCalls).toBeDefined();
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls![0]).toEqual({
      id: 'call_1',
      name: 'get_weather',
      input: { location: 'Tokyo' },
    });
  });

  it('should handle empty tool calls', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockStreamResult = {
      text: Promise.resolve('Just text'),
      toolCalls: Promise.resolve([]),
      finishReason: Promise.resolve('stop' as const),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    const result = await provider.generate([], [], mockConfig);

    expect(result.finishReason).toBe('stop');
    expect(result.content).toBe('Just text');
    expect(result.toolCalls).toBeUndefined();
  });

  it('should convert Tool parameters to AI SDK tool format', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockStreamResult = {
      text: Promise.resolve('Using tools'),
      toolCalls: Promise.resolve([]),
      finishReason: Promise.resolve('stop' as const),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    const tools: Tool[] = [
      {
        name: 'get_weather',
        description: 'Get weather for a location',
        parameters: z.any(),
        isReadOnly: true,
        isConcurrencySafe: true,
        execute: async () => 'sunny',
      },
    ];

    await provider.generate([], tools, mockConfig);

    expect(streamText).toHaveBeenCalledWith(
      expect.objectContaining({
        tools: {
          get_weather: {
            description: 'Get weather for a location',
            inputSchema: expect.anything(),
          },
        },
      }),
    );
  });

  it('should handle streamText sync errors and return error finish reason', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });
    (streamText as Mock).mockImplementation(() => {
      throw new Error('API call failed');
    });

    const provider = createOpenAIProvider();
    const result = await provider.generate([], [], mockConfig);

    expect(result.content).toBe('API call failed');
    expect(result.finishReason).toBe('error');
    expect(result.toolCalls).toBeUndefined();
  });

  describe('reasoning depth mapping', () => {
    const cases = [
      { depth: 0, expected: undefined, label: '0=不传递' },
      { depth: 1, expected: 'low', label: '1=低' },
      { depth: 2, expected: 'medium', label: '2=中' },
      { depth: 3, expected: 'high', label: '3=高' },
      { depth: 4, expected: 'xhigh', label: '4=深度思考' },
    ];

    for (const { depth, expected, label } of cases) {
      it(`reasoningDepth=${label}`, async () => {
        const mockModel = vi.fn();
        (createOpenAI as Mock).mockReturnValue({ chat: mockModel });
        const mockResult = {
          text: Promise.resolve('ok'),
          toolCalls: Promise.resolve([]),
          finishReason: Promise.resolve('stop' as const),
        };
        (streamText as Mock).mockReturnValue(mockResult);

        const provider = createOpenAIProvider();
        await provider.generate([], [], { ...mockConfig, reasoningDepth: depth });

        const callArgs = (streamText as Mock).mock.calls[0]?.[0];
        if (expected === undefined) {
          expect(callArgs?.providerOptions).toBeUndefined();
        } else {
          expect(callArgs?.providerOptions?.openai?.reasoningEffort).toBe(expected);
        }
      });
    }
  });

  it('should extract token usage from response', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockStreamResult = {
      text: Promise.resolve('Hello!'),
      toolCalls: Promise.resolve([]),
      finishReason: Promise.resolve('stop' as const),
      usage: Promise.resolve({
        promptTokens: 10,
        completionTokens: 20,
        totalTokens: 30,
      }),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    const result = await provider.generate([], [], mockConfig);

    expect(result.usage).toBeDefined();
    expect(result.usage!.promptTokens).toBe(10);
    expect(result.usage!.completionTokens).toBe(20);
  });

  it('should handle errors from stream property promises', async () => {
    const mockModel = vi.fn();
    (createOpenAI as Mock).mockReturnValue({ chat: mockModel });

    const mockStreamResult = {
      text: Promise.reject(new Error('Stream failed')),
      toolCalls: Promise.resolve([]),
      finishReason: Promise.resolve('stop' as const),
    };
    (streamText as Mock).mockReturnValue(mockStreamResult);

    const provider = createOpenAIProvider();
    const result = await provider.generate([], [], mockConfig);

    expect(result.content).toBe('Stream failed');
    expect(result.finishReason).toBe('error');
  });
});
