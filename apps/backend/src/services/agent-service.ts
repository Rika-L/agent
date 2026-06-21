/**
 * Agent 服务 — 编排 agent 循环。
 *
 * 管理 agent 生命周期，连接工具系统、
 * 权限引擎和 MCP 网关。
 */

import { createAgentLoop } from '@rika-agent/agent-engine';
import { createPermissionEngine } from '@rika-agent/permission-engine';
import type { AgentEvent, AgentTerminal, Message } from '@rika-agent/shared';
import { createRegistry, getDefaultTools } from '@rika-agent/tool-system';
import { createAgentConfig } from '../config.js';
import type { RuntimeConfig } from '../config.js';
import { logger } from '../logger.js';

export interface AgentService {
  processMessage(
    text: string,
    runtimeConfig: RuntimeConfig,
    settings?: {
      provider?: string;
      model?: string;
      apiKey?: string;
      reasoningDepth?: number;
    },
  ): AsyncGenerator<AgentEvent, AgentTerminal, void>;
  interrupt(): void;
}

export function createAgentService(): AgentService {
  const registry = createRegistry();
  const permissionEngine = createPermissionEngine();
  let abortController = new AbortController();

  for (const tool of getDefaultTools()) {
    registry.register(tool, 'builtin');
  }

  return {
    async *processMessage(text, runtimeConfig, settings?): AsyncGenerator<AgentEvent, AgentTerminal, void> {
      abortController = new AbortController();
      let agentConfig;
      try {
        agentConfig = createAgentConfig(runtimeConfig, settings);
        logger.info(
          `Agent 请求: provider=${agentConfig.provider} model=${agentConfig.model} msg="${text.slice(0, 50)}"`,
        );
      } catch (err) {
        logger.error('创建 Agent 配置失败:', String(err));
        yield { type: 'error', message: String(err) };
        return { reason: 'error', error: err as Error };
      }
      const tools = registry.getEnabled();

      const userMessage: Message = {
        id: `msg_${Date.now()}`,
        role: 'user',
        content: text,
        createdAt: new Date(),
      };

      const generator = createAgentLoop({
        config: agentConfig,
        tools,
        initialMessages: [userMessage],
        signal: abortController.signal,
      });

      return yield* generator;
    },

    interrupt() {
      abortController.abort();
    },
  };
}
