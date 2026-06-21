/**
 * MCP 会话管理器。
 *
 * 处理 MCP 连接生命周期：
 *  initialize → 能力协商 → 工具/资源/提示访问 → shutdown
 */

import type { McpCapabilities, McpServerConfig, McpToolDefinition } from './types.js';

export interface McpSession {
  config: McpServerConfig;
  capabilities: McpCapabilities;
  connected: boolean;

  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listTools(): Promise<McpToolDefinition[]>;
  callTool(name: string, args: Record<string, unknown>): Promise<unknown>;
}

export function createMcpSession(config: McpServerConfig): McpSession {
  let capabilities: McpCapabilities = {};
  let connected = false;

  return {
    config,
    get capabilities() {
      return capabilities;
    },
    get connected() {
      return connected;
    },

    async connect() {
      // 桩 — 阶段 3 中实现真实传输
      // Stdio: 生成子进程，通过 stdin/stdout 进行 JSON-RPC 通信
      // SSE: HTTP POST + 服务器推送事件
      capabilities = { tools: { listChanged: false } };
      connected = true;
    },

    async disconnect() {
      connected = false;
    },

    async listTools(): Promise<McpToolDefinition[]> {
      // 桩 — 发送 tools/list JSON-RPC 请求
      return [];
    },

    async callTool(_name: string, _args: Record<string, unknown>): Promise<unknown> {
      // 桩 — 发送 tools/call JSON-RPC 请求
      return null;
    },
  };
}
