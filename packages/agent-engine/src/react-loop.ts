/**
 * ReAct 循环 — Agent 的核心。
 *
 * AsyncGenerator 模式：
 * - 自然背压 (yield 暂停直到调用 .next())
 * - 通过 return() 实现干净取消
 * - 类型化的终端状态 (可辨识联合)
 *
 * 参考: Claude Code 的 query.ts (~1700 行)
 */

import { randomUUID } from 'node:crypto';

import type { AgentEvent, AgentTerminal, Message } from '@rika-agent/shared';
import { createProvider } from './providers/index.js';
import type { AgentParams } from './types.js';

export async function* createAgentLoop(params: AgentParams): AsyncGenerator<AgentEvent, AgentTerminal, void> {
  const { config, tools, initialMessages, signal } = params;
  let turnCount = 0;
  let retryCount = 0;
  const MAX_RETRIES = 2;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const messages: Message[] = initialMessages ?? [];

  // 创建 LLM Provider 实例 (在循环外创建，复用实例)
  const provider = createProvider(config.provider);

  // 注入系统提示词 (如果尚未存在)
  if (config.systemPrompt && !messages.some((m) => m.role === 'system')) {
    messages.unshift({
      id: randomUUID(),
      role: 'system',
      content: config.systemPrompt,
      createdAt: new Date(),
    });
  }

  while (true) {
    // 步骤 1: 检查停止条件
    if (signal?.aborted) {
      return { reason: 'user_abort' };
    }
    if (turnCount >= (config.maxTokens ?? 100)) {
      return { reason: 'max_turns', turns: turnCount };
    }

    // 步骤 2: LLM 调用 (真实 Provider)
    const response = await provider.generate(messages, tools, {
      apiKey: config.apiKey ?? '',
      model: config.model,
      baseUrl: config.baseUrl,
      temperature: config.temperature,
      maxTokens: config.maxTokens,
      reasoningDepth: config.reasoningDepth,
    });

    // 步骤 3: 将 assistant 响应追加到消息历史
    messages.push({
      id: randomUUID(),
      role: 'assistant',
      content: response.content,
      toolCalls: response.toolCalls,
      createdAt: new Date(),
    });

    yield { type: 'text_delta', content: response.content };

    // 步骤 3.5: 累积 token 用量
    if (response.usage) {
      totalInputTokens += response.usage.promptTokens;
      totalOutputTokens += response.usage.completionTokens;
    }

    // 步骤 4: 根据 finishReason 分支处理
    switch (response.finishReason) {
      case 'stop': {
        yield {
          type: 'done',
          content: response.content,
          usage: {
            inputTokens: totalInputTokens,
            outputTokens: totalOutputTokens,
            totalTokens: totalInputTokens + totalOutputTokens,
          },
        };
        return { reason: 'completed', content: response.content };
      }
      case 'tool_use':
        break; // 继续到工具执行
      case 'error': {
        retryCount++;
        if (retryCount <= MAX_RETRIES) {
          // 移除刚才添加的 assistant 错误消息，重试 LLM 调用
          messages.pop();
          continue;
        }
        yield { type: 'error', message: response.content || 'LLM 调用失败（已重试）' };
        return {
          reason: 'error',
          error: new Error(response.content || 'LLM 调用失败'),
        };
      }
    }

    // 步骤 5: 解析并执行工具调用
    const toolCalls = response.toolCalls ?? [];
    if (toolCalls.length === 0) {
      // finishReason 为 tool_use 但无工具调用 → 视为完成
      yield {
        type: 'done',
        content: response.content,
        usage: {
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          totalTokens: totalInputTokens + totalOutputTokens,
        },
      };
      return { reason: 'completed', content: response.content };
    }

    for (const call of toolCalls) {
      yield { type: 'tool_use', toolCall: call };
      const tool = tools.find((t) => t.name === call.name);
      if (!tool) {
        const result = {
          output: `Tool '${call.name}' not found`,
          isError: true,
          durationMs: 0,
        };
        yield { type: 'tool_result', toolCallId: call.id, result };
        messages.push({
          id: randomUUID(),
          role: 'tool',
          content: `Error: Tool '${call.name}' not found`,
          toolCalls: [call],
          toolResult: result,
          createdAt: new Date(),
        });
        continue;
      }

      const ctx = {
        sessionId: '',
        workingDirectory: '',
        env: config.env ?? {},
        signal: signal ?? new AbortController().signal,
      };
      const start = Date.now();
      try {
        const output = await tool.execute(call.input, ctx);
        const result = { output, isError: false, durationMs: Date.now() - start };
        yield { type: 'tool_result', toolCallId: call.id, result };
        messages.push({
          id: randomUUID(),
          role: 'tool',
          content: String(output),
          toolCalls: [call],
          toolResult: result,
          createdAt: new Date(),
        });
      } catch (err) {
        const result = {
          output: String(err),
          isError: true,
          durationMs: Date.now() - start,
        };
        yield { type: 'tool_result', toolCallId: call.id, result };
        messages.push({
          id: randomUUID(),
          role: 'tool',
          content: String(err),
          toolCalls: [call],
          toolResult: result,
          createdAt: new Date(),
        });
      }
    }

	    turnCount++;

	    // 上下文窗口安全保护: 当消息总长度超过 50000 字符时裁剪
	    const totalLen = messages.reduce((sum, m) => sum + m.content.length, 0);
	    if (totalLen > 50000 && messages.length > 10) {
	      const systemMsgs = messages.filter(m => m.role === 'system');
	      const recentMsgs = messages.slice(-10);
	      messages.length = 0;
	      messages.push(...systemMsgs, ...recentMsgs);
	    }
	  }
	}
