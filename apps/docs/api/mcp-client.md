---
title: MCP Client API
---

# MCP Client API

`@rika-agent/mcp-client` 是基于 [MCP 规范](https://spec.modelcontextprotocol.io) 的客户端实现，使用 JSON-RPC 2.0 协议与 MCP 服务器通信。支持 Stdio（子进程 stdin/stdout）和 SSE（服务器推送事件）两种传输层。

## 导入

```typescript
import { createMcpSession } from '@rika-agent/mcp-client';
import type {
  McpSession,
  McpServerConfig,
  McpCapabilities,
  McpToolDefinition,
  McpResourceDefinition,
  McpPromptDefinition,
} from '@rika-agent/mcp-client';
```

## 类型定义

### McpServerConfig

MCP 服务器的连接配置。

```typescript
export interface McpServerConfig {
  /** 服务器名称 */
  name: string;

  /** 启动命令 */
  command: string;

  /** 命令行参数 */
  args: string[];

  /** 环境变量 */
  env?: Record<string, string>;

  /** 传输层类型 */
  transport: 'stdio' | 'sse';

  /** SSE 传输的端点 URL */
  url?: string;
}
```

| 属性 | 类型 | 说明 |
|------|------|------|
| `name` | `string` | 服务器名称，用于日志和路由 |
| `command` | `string` | 启动子进程的可执行文件路径 |
| `args` | `string[]` | 传递给命令的参数列表 |
| `env` | `Record<string, string>` (可选) | 附加环境变量 |
| `transport` | `'stdio' \| 'sse'` | 传输层协议选择 |
| `url` | `string` (可选) | SSE 模式下服务器的 HTTP 端点 |

#### 配置示例

```typescript
// Stdio 传输：本地子进程
const stdioConfig: McpServerConfig = {
  name: 'local-filesystem',
  command: 'node',
  args: ['dist/mcp-server.js'],
  env: { NODE_ENV: 'production' },
  transport: 'stdio',
};

// SSE 传输：远程服务器
const sseConfig: McpServerConfig = {
  name: 'remote-db',
  command: '',
  args: [],
  transport: 'sse',
  url: 'https://mcp.example.com/sse',
};
```

### McpCapabilities

会话初始化阶段协商的能力集。

```typescript
export interface McpCapabilities {
  tools?: { listChanged?: boolean };
  resources?: { subscribe?: boolean; listChanged?: boolean };
  prompts?: { listChanged?: boolean };
  sampling?: Record<string, never>;
}
```

| 能力 | 说明 |
|------|------|
| `tools` | 服务器是否支持工具列表及变更通知 |
| `resources` | 服务器是否支持资源订阅和列表变更通知 |
| `prompts` | 服务器是否支持提示模板列表及变更通知 |
| `sampling` | 服务器是否支持发起的 LLM 采样请求 |

### McpToolDefinition

服务器暴露的工具元数据。

```typescript
export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}
```

| 属性 | 说明 |
|------|------|
| `name` | 工具名称，LLM 调用时使用 |
| `description` | 工具描述，供 LLM 理解功能 |
| `inputSchema` | JSON Schema 格式的输入描述 |

### McpResourceDefinition

服务器暴露的资源元数据。

```typescript
export interface McpResourceDefinition {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}
```

| 属性 | 说明 |
|------|------|
| `uri` | 资源唯一 URI，如 `file:///path/to/file` |
| `name` | 资源可读名称 |
| `description` | 可选描述 |
| `mimeType` | MIME 类型，如 `text/plain`、`application/json` |

### McpPromptDefinition

服务器暴露的提示模板元数据。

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
```

| 属性 | 说明 |
|------|------|
| `name` | 提示名称 |
| `description` | 可选描述 |
| `arguments` | 模板参数列表，支持 `required` 标记 |

## McpSession

MCP 会话接口，管理单个 MCP 服务器的完整生命周期。

```typescript
export interface McpSession {
  /** 服务器配置 */
  config: McpServerConfig;

  /** 协商后的能力 */
  capabilities: McpCapabilities;

  /** 连接状态 */
  connected: boolean;

  /** 建立连接 → 能力协商 */
  connect(): Promise<void>;

  /** 断开连接 → 资源清理 */
  disconnect(): Promise<void>;

  /** 获取服务器可用工具列表 */
  listTools(): Promise<McpToolDefinition[]>;

  /** 调用服务器上的工具 */
  callTool(name: string, args: Record<string, unknown>): Promise<unknown>;
}
```

### 会话生命周期

```
createMcpSession(config)
       │
       ▼
   connect()
       │
       ├─ Stdio: child_process.spawn(command, args, { env, stdio })
       │          → JSON-RPC over stdin/stdout
       │
       └─ SSE:   HTTP POST to url + EventSource for server-sent events
                  → JSON-RPC over HTTP + SSE
       │
       ▼
  initialize → capabilities negotiation
       │
       ▼
   listTools() / callTool() / (resources / prompts)
       │
       ▼
   disconnect() → cleanup
```

## createMcpSession()

创建并返回一个 MCP 会话实例。

```typescript
export function createMcpSession(config: McpServerConfig): McpSession
```

### 使用示例

```typescript
import { createMcpSession } from '@rika-agent/mcp-client';

async function main() {
  const session = createMcpSession({
    name: 'github-mcp',
    command: 'npx',
    args: ['@modelcontextprotocol/server-github'],
    transport: 'stdio',
  });

  // 建立连接
  await session.connect();
  console.log(`已连接: ${session.connected}`);
  console.log(`能力:`, session.capabilities);

  // 获取工具列表
  const tools = await session.listTools();
  for (const tool of tools) {
    console.log(`  工具: ${tool.name} — ${tool.description}`);
  }

  // 调用工具
  const result = await session.callTool('search_issues', {
    query: 'bug',
    limit: 10,
  });
  console.log(`结果:`, result);

  // 清理
  await session.disconnect();
}
```

### 多会话管理

```typescript
import { createMcpSession } from '@rika-agent/mcp-client';
import type { McpSession, McpServerConfig } from '@rika-agent/mcp-client';

const servers: McpServerConfig[] = [
  { name: 'fs', command: 'node', args: ['fs-server.js'], transport: 'stdio' },
  { name: 'db', command: 'node', args: ['db-server.js'], transport: 'stdio' },
];

const sessions: McpSession[] = servers.map(createMcpSession);

// 并行连接
await Promise.all(sessions.map((s) => s.connect()));

// 聚合所有工具
const allTools = await Promise.all(sessions.map((s) => s.listTools()));

// 并行关闭
await Promise.all(sessions.map((s) => s.disconnect()));
```

### 集成到 ToolRegistry

```typescript
import { createRegistry } from '@rika-agent/tool-system';
import { createMcpSession } from '@rika-agent/mcp-client';
import { z } from 'zod';

async function registerMcpTools() {
  const registry = createRegistry();
  const session = createMcpSession({
    name: 'my-server',
    command: 'node',
    args: ['server.js'],
    transport: 'stdio',
  });

  await session.connect();
  const toolDefs = await session.listTools();

  for (const def of toolDefs) {
    registry.register(
      {
        name: `mcp_${def.name}`,
        description: `[MCP] ${def.description}`,
        parameters: z.object({}),
        isReadOnly: false,
        isConcurrencySafe: false,
        async execute(input, ctx) {
          return await session.callTool(def.name, input);
        },
      },
      'mcp'
    );
  }

  return registry;
}
```

## 传输层说明

### Stdio 传输

- 通过 `child_process.spawn()` 启动子进程
- JSON-RPC 请求写入子进程的 `stdin`
- JSON-RPC 响应和通知从子进程的 `stdout` 读取
- `stderr` 用于日志和诊断信息

### SSE 传输

- 使用 `EventSource` 或 `fetch` 监听服务器推送事件
- 通过 HTTP POST 发送 JSON-RPC 请求到 `url`
- 适合远程/容器化部署场景

## 设计要点

- **JSON-RPC 2.0** — 遵循 MCP 规范标准协议
- **懒连接** — `createMcpSession()` 不自动连接，需显式调用 `connect()`
- **能力协商** — `initialize` 阶段自动协商双方能力
- **来源标记** — MCP 工具通过 `source: 'mcp'` 注册，便于权限策略追溯
- **桩代码阶段** — 当前 `connect()` / `listTools()` / `callTool()` 为桩实现，真实传输将在阶段 3 中实现
