/**
 * Agent 服务 — 编排 agent 循环。
 *
 * 管理 agent 生命周期，连接工具系统、
 * 权限引擎和 MCP 网关。
 */

import {
  createAgentLoop,
} from '@rika-agent/agent-engine';
import { createRegistry } from '@rika-agent/tool-system';
import { createPermissionEngine } from '@rika-agent/permission-engine';
import type { AgentEvent, AgentTerminal, Tool, Message } from '@rika-agent/shared';

export interface AgentService {
  processMessage(
    text: string,
    tools?: Tool[]
  ): AsyncGenerator<AgentEvent, AgentTerminal, void>;
  interrupt(): void;
}

export function createAgentService(): AgentService {
  const registry = createRegistry();
  const permissionEngine = createPermissionEngine();
  const abortController = new AbortController();

  return {
    async *processMessage(text: string, extraTools: Tool[]) {
      // 注册任何额外的工具
      for (const tool of extraTools) {
        registry.register(tool, 'builtin');
      }

      // 创建 agent 循环
      const { generator } = createAgentLoop({
        config: {
          model: 'gpt-4',
          provider: 'openai',
          maxTokens: 4096,
          systemPrompt: 'You are rika-agent, a helpful AI coding assistant.',
        },
        tools: registry.getEnabled(),
        signal: abortController.signal,
      });

      yield* generator;
    },

    interrupt() {
      abortController.abort();
    },
  };
}
