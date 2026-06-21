/**
 * OpenAI LLM Provider
 *
 * 基于 Vercel AI SDK (@ai-sdk/openai + ai) 实现。
 * 支持文本生成和工具调用。
 */

import { streamText, tool as aiTool } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import type { ModelMessage, ToolSet, LanguageModel, FinishReason } from 'ai';
import type { Message, Tool } from '@rika-agent/shared';
import type { LLMProvider, LLMResponse, ProviderConfig } from './types.js';

/**
 * 创建 OpenAI LLM Provider 实例。
 * 使用 Vercel AI SDK 的 streamText API 与 OpenAI API 通信。
 */
export function createOpenAIProvider(): LLMProvider {
  return {
    async generate(
      messages: Message[],
      tools: Tool[],
      config: ProviderConfig,
    ): Promise<LLMResponse> {
      try {
        const openai = createOpenAI({
          apiKey: config.apiKey,
          ...(config.baseUrl ? { baseURL: config.baseUrl } : {}),
        });

        const { system, modelMessages } = toModelMessages(messages);

        const result = streamText({
          model: openai.chat(config.model),
          messages: modelMessages,
          ...(system ? { system } : {}),
          ...(Object.keys(tools).length > 0
            ? { tools: convertTools(tools) }
            : {}),
          temperature: config.temperature ?? 0,
          maxOutputTokens: config.maxTokens ?? 4096,
          ...(config.reasoningDepth !== undefined && config.reasoningDepth > 0
            ? {
                providerOptions: {
                  openai: {
                    reasoningEffort:
                      config.reasoningDepth >= 4
                        ? 'xhigh'
                        : config.reasoningDepth >= 3
                          ? 'high'
                          : config.reasoningDepth >= 2
                            ? 'medium'
                            : 'low',
                  },
                },
              }
            : {}),
        });

        const [text, toolCalls, finishReason, usage] = await Promise.all([
          result.text,
          result.toolCalls,
          result.finishReason,
          result.usage,
        ]);

        const mappedToolCalls = toolCalls?.map((tc) => ({
          id: tc.toolCallId,
          name: tc.toolName,
          input: tc.input as Record<string, unknown>,
        }));

        return {
          content: text ?? '',
          toolCalls:
            mappedToolCalls?.length ? mappedToolCalls : undefined,
          finishReason: mapFinishReason(finishReason),
          usage: usage
            ? {
                promptTokens: usage.promptTokens,
                completionTokens: usage.completionTokens,
              }
            : undefined,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[Provider] LLM 调用失败:', msg);
        return { content: msg, finishReason: 'error' };
      }
    },
  };
}

/**
 * 将 @rika-agent/shared 的 Message[] 转换为 AI SDK 的 ModelMessage[]。
 * 从消息列表中提取 system 消息作为 system 参数，其余转为 model messages。
 */
function toModelMessages(
  messages: Message[],
): { system?: string; modelMessages: ModelMessage[] } {
  let system: string | undefined;
  const modelMessages: ModelMessage[] = [];

  for (const msg of messages) {
    switch (msg.role) {
      case 'system': {
        system = system ? `${system}\n${msg.content}` : msg.content;
        break;
      }
      case 'user': {
        modelMessages.push({ role: 'user', content: msg.content });
        break;
      }
      case 'assistant': {
        const parts: Array<
          { type: 'text'; text: string }
          | { type: 'tool-call'; toolCallId: string; toolName: string; input: unknown }
        > = [];
        if (msg.content) {
          parts.push({ type: 'text', text: msg.content });
        }
        if (msg.toolCalls) {
          for (const tc of msg.toolCalls) {
            parts.push({
              type: 'tool-call',
              toolCallId: tc.id,
              toolName: tc.name,
              input: tc.input,
            });
          }
        }
        modelMessages.push({
          role: 'assistant',
          content:
            parts.length === 1 && parts[0]?.type === 'text'
              ? parts[0].text
              : parts,
        });
        break;
      }
      case 'tool': {
        const toolResult = msg.toolResult;
        modelMessages.push({
          role: 'tool',
          content: [
            {
              type: 'tool-result',
              toolCallId: msg.toolCalls?.[0]?.id ?? '',
              toolName: msg.toolCalls?.[0]?.name ?? '',
              output: toolResult?.isError
                ? { type: 'error-text', value: String(toolResult.output ?? msg.content) }
                : { type: 'text', value: String(toolResult?.output ?? msg.content) },
            },
          ],
        });
        break;
      }
    }
  }

  return { system, modelMessages };
}

/**
 * 将 @rika-agent/shared 的 Tool[] 转换为 AI SDK 的 ToolSet。
 */
function convertTools(tools: Tool[]): ToolSet {
  const result: ToolSet = {};
  for (const tool of tools) {
    result[tool.name] = aiTool({
      description: tool.description,
      inputSchema: tool.parameters,
    });
  }
  return result;
}

/**
 * 将 AI SDK 的 FinishReason 映射为 Provider 统一的 finishReason。
 */
function mapFinishReason(
  reason: FinishReason,
): LLMResponse['finishReason'] {
  switch (reason) {
    case 'stop':
    case 'length':
      return 'stop';
    case 'tool-calls':
      return 'tool_use';
    case 'error':
    case 'content-filter':
      return 'error';
    default:
      return 'stop';
  }
}
