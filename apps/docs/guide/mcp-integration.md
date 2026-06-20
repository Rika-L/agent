---
title: MCP 集成
---

# MCP 集成

## 概述

MCP（Model Context Protocol）是一个开放协议，定义 AI 应用与外部工具/数据源之间的标准化通信方式。由 Anthropic 提出并开源，采用 **JSON-RPC 2.0** 作为传输格式。

核心架构遵循 **client-host-server** 模式：

```
┌─────────────────────┐
│   Host (rika-agent) │ ← 整体应用
│  ┌───────────────┐  │
│  │ MCP Client    │  │ ← 协议客户端
│  └──────┬────────┘  │
│         │ JSON-RPC  │
├─────────┼───────────┤
│         ▼           │
│  ┌───────────────┐  │
│  │ MCP Server    │  │ ← 工具提供者
│  │ (filesystem)  │  │
│  └───────────────┘  │
└─────────────────────┘
```

- **Host**: rika-agent 本体，管理多个 MCP 客户端连接
- **Client**: 每个 MCP 服务器对应一个客户端会话，负责协议通信
- **Server**: 外部进程，提供 Tools、Resources、Prompts 等能力

## JSON-RPC 2.0 基础

MCP 使用 JSON-RPC 2.0 作为通信协议：

```json
// 请求
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list",
  "params": {}
}

// 响应
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "tools": [
      {
        "name": "read_file",
        "description": "读取文件内容",
        "inputSchema": {
          "type": "object",
          "properties": {
            "path": { "type": "string" }
          },
          "required": ["path"]
        }
      }
    ]
  }
}
```

## 连接生命周期

MCP 会话经历完整的生命周期管理：

```
initialize → capability negotiation → use → shutdown
```

### 1. 初始化

```typescript
export interface McpCapabilities {
  tools?: { listChanged?: boolean };
  resources?: { subscribe?: boolean; listChanged?: boolean };
  prompts?: { listChanged?: boolean };
  sampling?: Record<string, never>;
}

export interface McpServerConfig {
  name: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
  transport: 'stdio' | 'sse';
  url?: string;
}
```

客户端发送 `initialize` 请求，服务器返回支持的能力：

```typescript
// 握手阶段
async function handshake(
  config: McpServerConfig
): Promise<McpCapabilities> {
  const session = createMcpSession(config);
  await session.connect();

  const initResponse = await session.request('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {
      tools: { listChanged: true },
      resources: { subscribe: true },
    },
    clientInfo: {
      name: 'rika-agent',
      version: '0.1.0',
    },
  });

  // 能力协商完成
  return initResponse.capabilities;
}
```

### 2. 工具发现

初始化后，客户端通过 `tools/list` 发现服务器暴露的工具：

```typescript
export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

async function discoverTools(session: McpSession): Promise<McpToolDefinition[]> {
  const response = await session.request('tools/list', {});
  return response.tools;
}
```

### 3. 工具调用

```typescript
async function callRemoteTool(
  session: McpSession,
  name: string,
  args: Record<string, unknown>
): Promise<unknown> {
  const response = await session.request('tools/call', {
    name,
    arguments: args,
  });

  if (response.isError) {
    throw new Error(`MCP tool error: ${response.content}`);
  }

  return response.content;
}
```

### 4. 关闭

```typescript
async function shutdown(session: McpSession): Promise<void> {
  try {
    await session.request('shutdown', {});
  } finally {
    await session.disconnect();
  }
}
```

## Primitives（原语）

MCP 协议定义四种核心原语：

| 原语 | 描述 | 访问模式 |
|------|------|----------|
| **Tools** | 服务器暴露的可执行函数 | 请求-响应 |
| **Resources** | 结构化上下文数据（文件、数据库等） | 读取/订阅 |
| **Prompts** | 模板化消息 | 动态获取 |
| **Sampling** | 服务器发起的 LLM 请求 | 请求-响应 |

### Tools

Tools 是 MCP 中最常用的原语。每个 tool 由名称、描述和 JSON Schema 输入定义：

```typescript
const filesystemTools: McpToolDefinition[] = [
  {
    name: 'read_file',
    description: '读取文件的完整内容',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '文件路径' },
      },
      required: ['path'],
    },
  },
  {
    name: 'write_file',
    description: '写入文件内容（覆盖已存在文件）',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string' },
        content: { type: 'string' },
      },
      required: ['path', 'content'],
    },
  },
];
```

### Resources

Resources 提供结构化的上下文数据，支持订阅变更通知：

```typescript
export interface McpResourceDefinition {
  uri: string;           // 唯一资源标识符
  name: string;          // 人类可读名称
  description?: string;  // 描述
  mimeType?: string;     // 媒体类型
}

// 订阅资源变更
const subscription = await session.request('resources/subscribe', {
  uri: 'file:///config/app.json',
});

// 收到变更通知时重新读取
session.on('notifications/resources/list_changed', async () => {
  const updated = await session.request('resources/read', {
    uri: 'file:///config/app.json',
  });
});
```

### Prompts

Prompts 是模板化消息，服务器可以定义带参数的提示模板：

```typescript
export interface McpPromptDefinition {
  name: string;
  description?: string;
  arguments: Array<{
    name: string;
    description?: string;
    required?: boolean;
  }>;
}

// 获取 prompt 模板
const prompt = await session.request('prompts/get', {
  name: 'code_review',
  arguments: {
    language: 'typescript',
    file_path: 'src/index.ts',
  },
});
```

### Sampling

Sampling 允许服务器向 Host 发起 LLM 请求。这是一个可选能力，需要双方协商支持：

```typescript
// 服务器发起采样请求
const samplingRequest = {
  method: 'sampling/createMessage',
  params: {
    messages: [
      { role: 'user', content: { type: 'text', text: '总结这段代码' } },
    ],
    maxTokens: 1000,
  },
};

// Host 处理采样请求
session.onRequest('sampling/createMessage', async (params) => {
  const llmResponse = await callLLM(params.messages, params.maxTokens);
  return llmResponse;
});
```

## 传输层

MCP 支持三种传输方式：

### Stdio Transport

子进程通信，适合本地运行：

```typescript
// Stdio 客户端实现
class StdioTransport {
  private process: ChildProcess;

  async connect(command: string, args: string[], env?: Record<string, string>) {
    this.process = spawn(command, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, ...env },
    });

    const rl = readline.createInterface({
      input: this.process.stdout!,
    });

    for await (const line of rl) {
      const message = JSON.parse(line);
      this.handleMessage(message);
    }
  }

  async send(message: JSONRpcMessage) {
    this.process.stdin!.write(JSON.stringify(message) + '\n');
  }

  async disconnect() {
    this.process.kill();
  }
}
```

### SSE Transport

服务器推送事件，适合远程连接：

```typescript
class SseTransport {
  private url: string;
  private eventSource?: EventSource;

  async connect(url: string) {
    this.url = url;

    // 建立 SSE 连接
    this.eventSource = new EventSource(url);
    this.eventSource.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.handleMessage(message);
    };

    // 初始化握手
    await this.fetch('/initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
    });
  }

  private async fetch(endpoint: string, body: unknown) {
    const res = await fetch(this.url + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.json();
  }
}
```

### Streamable HTTP Transport

基于 HTTP 的流式传输，结合了请求-响应和 SSE 的优势：

```typescript
class StreamableHttpTransport {
  private baseUrl: string;

  async callTool(name: string, args: unknown) {
    const res = await fetch(`${this.baseUrl}/tools/call`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, arguments: args }),
    });

    // 流式响应处理
    if (res.headers.get('Content-Type') === 'text/event-stream') {
      const reader = res.body!.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        yield this.parseSSEChunk(value);
      }
    } else {
      yield await res.json();
    }
  }
}
```

## mcp-client 包设计

`@rika-agent/mcp-client` 包结构：

```
packages/mcp-client/src/
├── index.ts      # 导出
├── types.ts      # 类型定义
└── session.ts    # 会话管理
```

### 会话接口

```typescript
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
    get capabilities() { return capabilities; },
    get connected() { return connected; },

    async connect() {
      // Stdio: 生成子进程，通过 stdin/stdout JSON-RPC 通信
      // SSE: HTTP POST + 服务器推送事件
      capabilities = { tools: { listChanged: false } };
      connected = true;
    },

    async disconnect() {
      connected = false;
    },

    async listTools(): Promise<McpToolDefinition[]> {
      // 发送 tools/list JSON-RPC 请求
      return [];
    },

    async callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
      // 发送 tools/call JSON-RPC 请求
      return null;
    },
  };
}
```

## MCP 工具自动注册到 Tool Registry

MCP 服务器的工具自动映射为 `Tool` 接口对象并注册到全局注册表：

```typescript
import type { Tool } from '@rika-agent/shared';
import { z } from 'zod';
import type { McpSession, McpToolDefinition } from '@rika-agent/mcp-client';

function mcpToolToTool(session: McpSession, def: McpToolDefinition): Tool {
  return {
    name: def.name,
    description: def.description,
    parameters: jsonSchemaToZod(def.inputSchema),
    isReadOnly: true,         // MCP 工具默认视为只读
    isConcurrencySafe: false, // 串行执行
    maxResultSizeChars: 100_000,

    async execute(input, context) {
      return session.callTool(def.name, input);
    },
  };
}

// 自动注册流程
async function registerMcpTools(
  registry: ToolRegistry,
  session: McpSession,
  serverName: string
): Promise<void> {
  const definitions = await session.listTools();

  for (const def of definitions) {
    const tool = mcpToolToTool(session, def);
    registry.register(tool, 'mcp');
    console.log(`[MCP] 注册工具: ${serverName}/${def.name}`);
  }
}
```

## 完整集成示例

```typescript
import { createMcpSession } from '@rika-agent/mcp-client';
import { createRegistry } from '@rika-agent/tool-system';
import type { McpServerConfig } from '@rika-agent/mcp-client';

// 配置 MCP 服务器
const configs: McpServerConfig[] = [
  {
    name: 'filesystem',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem', '/workspace'],
    transport: 'stdio',
  },
  {
    name: 'github',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-github'],
    env: { GITHUB_TOKEN: process.env.GITHUB_TOKEN! },
    transport: 'stdio',
  },
];

// 启动所有 MCP 连接并注册工具
const registry = createRegistry();

for (const config of configs) {
  const session = createMcpSession(config);
  await session.connect();

  const tools = await session.listTools();
  for (const def of tools) {
    registry.register({
      name: `${config.name}_${def.name}`,
      description: def.description,
      parameters: jsonSchemaToZod(def.inputSchema),
      isReadOnly: true,
      isConcurrencySafe: false,
      async execute(input) {
        return session.callTool(def.name, input);
      },
    }, 'mcp');
  }
}

// Agent 循环中统一使用
console.log(registry.getEnabled().length); // 内置 + MCP 工具总数
```

MCP 集成使 rika-agent 能够无缝接入外部工具生态。详见 [工具系统](./tool-system.md) 了解工具注册，[Skill 开发](./skill-development.md) 了解如何在 skill 中封装 MCP 服务器。
