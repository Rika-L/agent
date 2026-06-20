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

import type {
  AgentEvent,
  AgentTerminal,
  Message,
} from '@rika-agent/shared';
import type { AgentParams } from './types.js';

export async function* createAgentLoop(
  params: AgentParams
): AsyncGenerator<AgentEvent, AgentTerminal, void> {
  const { config, tools, initialMessages, signal } = params;
  let turnCount = 0;
  const messages: Message[] = initialMessages ?? [];

  yield { type: 'text_delta', content: 'Agent loop initialized.\n' };

  while (true) {
    // 步骤 1: 检查停止条件
    if (signal?.aborted) {
      return { reason: 'user_abort' };
    }
    if (turnCount >= (config.maxTokens ?? 100)) {
      return { reason: 'max_turns', turns: turnCount };
    }

    // 步骤 2: 组装上下文 (压缩在此发生)
    const context = assembleContext(messages, config.systemPrompt);

    // 步骤 3: 模型调用 (桩代码 — 真实 LLM 集成待定)
    const response = await callModel(context, config);
    if (!response) {
      return { reason: 'error', error: new Error('Model returned no response') };
    }

    yield { type: 'text_delta', content: response.content };

    // 步骤 4: 从响应中解析工具调用
    const toolCalls = parseToolCalls(response);
    if (toolCalls.length === 0) {
      // 无工具 → 完成
      yield { type: 'done', content: response.content };
      return { reason: 'completed', content: response.content };
    }

    // 步骤 5: 执行每个工具
    for (const call of toolCalls) {
      yield { type: 'tool_use', toolCall: call };
      const tool = tools.find((t) => t.name === call.name);
      if (!tool) {
        yield {
          type: 'tool_result',
          toolCallId: call.id,
          result: { output: `Tool '${call.name}' not found`, isError: true, durationMs: 0 },
        };
        continue;
      }

      // 权限检查 (委托给权限引擎)
      const ctx = { sessionId: '', workingDirectory: '', env: {}, signal: new AbortSignal() };
      const start = Date.now();
      try {
        const output = await tool.execute(call.input, ctx);
        yield {
          type: 'tool_result',
          toolCallId: call.id,
          result: { output, isError: false, durationMs: Date.now() - start },
        };
      } catch (err) {
        yield {
          type: 'tool_result',
          toolCallId: call.id,
          result: { output: String(err), isError: true, durationMs: Date.now() - start },
        };
      }
    }

    turnCount++;
  }
}

// --- 内部辅助函数 (目前为桩代码) ---

interface Context {
  messages: Message[];
  systemPrompt: string;
}

function assembleContext(messages: Message[], systemPrompt: string): Context {
  return { messages, systemPrompt };
}

interface ModelResponse {
  content: string;
  toolCalls?: Array<{ id: string; name: string; input: Record<string, unknown> }>;
}

async function callModel(_context: Context, _config: { model: string; provider: string }): Promise<ModelResponse | null> {
  // 桩代码 — 第二阶段实现真正的 LLM 提供者集成
  return { content: '', toolCalls: [] };
}

function parseToolCalls(response: ModelResponse) {
  return response.toolCalls ?? [];
}
