---
title: Tool System API
---

# Tool System API

`@rika-agent/tool-system` 提供统一的工具抽象层，采用默认安全的 **Fail-Closed** 机制——忘记声明 `isReadOnly` 或 `isConcurrencySafe` 属性将获得更安全的行为。

## 导入

```typescript
import { createRegistry } from '@rika-agent/tool-system';
import type { ToolRegistry } from '@rika-agent/tool-system';
import type { Tool, ToolContext, ToolRegistration } from '@rika-agent/shared';
import type { PermissionResult, PermissionRule, PermissionMode } from '@rika-agent/shared';
```

## 类型定义

### Tool

工具的核心接口，所有工具（内置、MCP、Skill）都必须实现此接口。

```typescript
export interface Tool<TInput = unknown, TOutput = unknown> {
  /** 工具唯一名称 */
  name: string;

  /** 面向 LLM 的可读描述 */
  description: string;

  /** 输入验证的 Zod schema */
  parameters: z.ZodSchema<TInput>;

  /** 默认 false（需要权限） */
  isReadOnly: boolean;

  /** 默认 false（串行执行，不可并发） */
  isConcurrencySafe: boolean;

  /** 执行前验证输入 */
  validateInput?(input: unknown): ValidationResult;

  /** 工具级权限检查（流水线步骤 1） */
  checkPermissions?(
    input: TInput,
    context: PermissionContext
  ): PermissionResult;

  /** 检查输入是否具有破坏性（如删除文件） */
  isDestructive?(input: TInput): boolean;

  /** 执行工具逻辑 */
  execute(input: TInput, context: ToolContext): Promise<TOutput>;

  /** 可选的清理操作（关闭句柄、释放资源等） */
  cleanup?(context: ToolContext): Promise<void>;

  /** 结果最大字符数，超限后自动持久化到磁盘（避免上下文窗口膨胀） */
  maxResultSizeChars?: number;
}
```

| 属性 | 类型 | Fail-Closed 默认值 | 说明 |
|------|------|-------------------|------|
| `name` | `string` | — | 工具唯一标识，用于 LLM 函数调用路由 |
| `description` | `string` | — | 供 LLM 理解工具用途 |
| `parameters` | `ZodSchema` | — | 运行时输入验证 |
| `isReadOnly` | `boolean` | `false` | 只读工具可绕过部分权限检查 |
| `isConcurrencySafe` | `boolean` | `false` | 安全工具可并行执行 |
| `validateInput` | 方法 | 可选 | 执行前的自定义校验钩子 |
| `checkPermissions` | 方法 | 可选 | 工具级权限钩子，返回 `passthrough` 交由流水线继续 |
| `isDestructive` | 方法 | 可选 | auto 模式下自动识别破坏性操作 |
| `execute` | 方法 | **必需** | 核心执行逻辑 |
| `cleanup` | 方法 | 可选 | 资源清理 |
| `maxResultSizeChars` | `number` | 可选 | 结果大小限制，超限自动裁剪 |

### ToolContext

```typescript
export interface ToolContext {
  sessionId: string;
  workingDirectory: string;
  env: Record<string, string>;
  signal: AbortSignal;
}
```

### ToolRegistration

```typescript
export interface ToolRegistration {
  tool: Tool;
  source: 'builtin' | 'mcp' | 'skill';
  enabled: boolean;
}
```

`source` 字段区分工具来源，便于权限规则按来源做策略控制。

### PermissionResult

工具级权限检查的返回值。

```typescript
export type PermissionResult =
  | { type: 'allow' }
  | { type: 'deny'; reason: string }
  | { type: 'ask'; message: string }
  | { type: 'passthrough' };
```

| 变体 | 含义 |
|------|------|
| `allow` | 跳过流水线后续检查 |
| `deny` | 直接拒绝，附带理由 |
| `ask` | 需要用户确认 |
| `passthrough` | 交由流水线继续评估（默认推荐） |

### PermissionContext

```typescript
export interface PermissionContext {
  mode: PermissionMode;
  rules: PermissionRule[];
}
```

### PermissionRule

```typescript
export interface PermissionRule {
  id: string;
  pattern: string;
  effect: 'allow' | 'deny' | 'ask';
  toolName: string;
  source: 'project' | 'user' | 'policy';
}
```

| 属性 | 说明 |
|------|------|
| `id` | 规则唯一标识 |
| `pattern` | 匹配模式（如 glob） |
| `effect` | 规则效果 |
| `toolName` | 目标工具名，支持 `*` 通配 |
| `source` | 规则来源，用于优先级排序 |

### PermissionMode

```typescript
export type PermissionMode =
  | 'default'
  | 'acceptEdits'
  | 'plan'
  | 'auto'
  | 'dontAsk'
  | 'bypassPermissions';
```

### ValidationResult

```typescript
export interface ValidationResult {
  success: boolean;
  error?: string;
}
```

## ToolRegistry

工具注册表接口及其默认实现。

### 接口

```typescript
export interface ToolRegistry {
  register(tool: Tool, source: ToolRegistration['source']): void;
  unregister(name: string): void;
  get(name: string): Tool | undefined;
  getAll(): Tool[];
  getEnabled(): Tool[];
}
```

| 方法 | 说明 |
|------|------|
| `register(tool, source)` | 注册工具，标记来源 |
| `unregister(name)` | 按名称注销工具 |
| `get(name)` | 获取指定工具，不存在返回 `undefined` |
| `getAll()` | 返回所有注册的工具（含禁用） |
| `getEnabled()` | 仅返回启用的工具 |

### createRegistry()

创建默认的 `ToolRegistry` 实现，使用 `Map<string, ToolRegistration>` 作为后端存储。

```typescript
export function createRegistry(): ToolRegistry
```

#### 使用示例

```typescript
import { createRegistry } from '@rika-agent/tool-system';
import { z } from 'zod';

const registry = createRegistry();

registry.register(
  {
    name: 'read_file',
    description: '读取文件内容，支持任意文本格式',
    parameters: z.object({
      path: z.string().describe('文件路径'),
    }),
    isReadOnly: true,
    isConcurrencySafe: true,
    async execute(input, ctx) {
      const fs = await import('fs/promises');
      return await fs.readFile(input.path, 'utf-8');
    },
  },
  'builtin'
);

const tool = registry.get('read_file');
const allTools = registry.getAll();
const enabledTools = registry.getEnabled();

registry.unregister('read_file');
```

## 内置工具概览

工具系统规划了以下内置工具（按来源 `builtin` 注册）：

| 工具名 | 只读 | 安全 | 说明 |
|--------|------|------|------|
| `read_file` | ✅ | ✅ | 读取文件内容 |
| `write_file` | ❌ | ❌ | 写入文件 |
| `edit_file` | ❌ | ❌ | 精确替换编辑 |
| `glob` | ✅ | ✅ | 文件模式匹配 |
| `grep` | ✅ | ✅ | 内容搜索 |
| `bash` | ❌ | ❌ | 命令执行 |
| `web_fetch` | ✅ | ✅ | HTTP 请求 |
| `web_search` | ✅ | ✅ | 网页搜索 |

实际实现的工具列表可能与此不同。工具的具体行为由外层应用注入。

## 自定义工具示例

```typescript
import { createRegistry } from '@rika-agent/tool-system';
import { z } from 'zod';
import type { Tool, ToolContext, PermissionResult } from '@rika-agent/shared';

const searchCodeTool: Tool = {
  name: 'search_code',
  description: '在项目中搜索代码，支持正则表达式',
  parameters: z.object({
    pattern: z.string().describe('搜索模式，支持正则'),
    path: z.string().optional().describe('限定搜索路径'),
    maxResults: z.number().default(20).describe('最大结果数'),
  }),
  isReadOnly: true,
  isConcurrencySafe: true,
  maxResultSizeChars: 10_000,

  validateInput(input) {
    if (typeof input.pattern !== 'string' || input.pattern.length === 0) {
      return { success: false, error: 'pattern 必须是非空字符串' };
    }
    return { success: true };
  },

  async execute(input, ctx: ToolContext) {
    // 实际实现使用 ripgrep 或类似工具
    return `在 ${input.path ?? '项目根目录'} 中搜索 "${input.pattern}"...`;
  },
};

const registry = createRegistry();
registry.register(searchCodeTool, 'builtin');
```

### 注册 MCP 工具

```typescript
// 从 MCP 会话中获取工具并注册
const mcpSession = createMcpSession(serverConfig);
await mcpSession.connect();
const tools = await mcpSession.listTools();

for (const def of tools) {
  registry.register(
    {
      name: def.name,
      description: def.description,
      parameters: z.object(def.inputSchema as Record<string, z.ZodType>),
      isReadOnly: false,
      isConcurrencySafe: false,
      async execute(input, ctx) {
        return await mcpSession.callTool(def.name, input);
      },
    },
    'mcp'
  );
}
```

## 设计要点

- **Fail-Closed 默认值** — `isReadOnly = false`、`isConcurrencySafe = false`，遗忘即安全
- **IsDestructive 分类** — 用于 auto 模式区分读写操作
- **maxResultSizeChars** — 超大结果自动裁剪，防止上下文窗口溢出
- **来源追踪** — `ToolRegistration.source` 支持按来源做权限策略
- **Zod schema 验证** — 所有工具输入在 `execute` 前经过 schema 验证
