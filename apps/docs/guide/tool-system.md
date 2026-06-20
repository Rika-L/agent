---
title: 工具系统
---

# 工具系统

工具系统是 rika-agent 的核心抽象层。所有与外部世界的交互 —— 读文件、写文件、执行命令、网络请求 —— 都通过统一的 `Tool` 接口进行。

## 设计哲学

### Fail-Closed 默认值

安全优先：所有布尔型安全属性默认关闭，让不安全行为**必须显式声明**：

| 属性 | 默认值 | 含义 |
|------|--------|------|
| `isReadOnly` | `false` | 默认需要写权限 |
| `isConcurrencySafe` | `false` | 默认串行执行 |

忘记声明属性的开发者会获得更严格（也更安全）的行为。

### 类型安全

工具输入输出统一定义，入参使用 Zod schema 做运行时验证：

```typescript
import { z } from 'zod';

const ReadFileInput = z.object({
  path: z.string(),
  offset: z.number().optional(),
  limit: z.number().max(2000).optional(),
});
```

## Tool 接口

`packages/shared/src/types/tool.ts` 定义完整的工具接口：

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

  /** 默认 false（串行执行） */
  isConcurrencySafe: boolean;

  /** 执行前验证输入 */
  validateInput?(input: unknown): ValidationResult;

  /** 工具级权限检查 */
  checkPermissions?(
    input: TInput,
    context: PermissionContext
  ): PermissionResult;

  /** 检查输入是否具有破坏性 */
  isDestructive?(input: TInput): boolean;

  /** 执行工具 */
  execute(input: TInput, context: ToolContext): Promise<TOutput>;

  /** 可选的清理操作 */
  cleanup?(context: ToolContext): Promise<void>;

  /** 结果最大字符数（超限→磁盘持久化） */
  maxResultSizeChars?: number;
}
```

### 关键方法详解

| 方法 | 作用 | 何时需要 |
|------|------|----------|
| `execute` | 核心执行逻辑 | 始终需要 |
| `validateInput` | 运行时输入校验 | 输入有额外约束（如文件路径合法性） |
| `checkPermissions` | 工具级权限决策 | 工具需要基于输入动态判定权限 |
| `isDestructive` | 判断是否具有破坏性 | 权限模式 `acceptEdits` 需要区分 |
| `cleanup` | 资源清理 | 工具持有文件句柄、子进程等资源 |

### 辅助类型

```typescript
export interface ToolContext {
  sessionId: string;
  workingDirectory: string;
  env: Record<string, string>;
  signal: AbortSignal;
}

export interface ValidationResult {
  success: boolean;
  error?: string;
}

export type PermissionResult =
  | { type: 'allow' }
  | { type: 'deny'; reason: string }
  | { type: 'ask'; message: string }
  | { type: 'passthrough' };
```

## 注册表模式

`createRegistry` 提供工具管理能力：

```typescript
export interface ToolRegistry {
  register(tool: Tool, source: ToolRegistration['source']): void;
  unregister(name: string): void;
  get(name: string): Tool | undefined;
  getAll(): Tool[];
  getEnabled(): Tool[];
}

export interface ToolRegistration {
  tool: Tool;
  source: 'builtin' | 'mcp' | 'skill';
  enabled: boolean;
}
```

实现核心是一个 `Map<string, ToolRegistration>`：

```typescript
export function createRegistry(): ToolRegistry {
  const tools = new Map<string, ToolRegistration>();

  return {
    register(tool: Tool, source: ToolRegistration['source']) {
      tools.set(tool.name, { tool, source, enabled: true });
    },

    unregister(name: string) {
      tools.delete(name);
    },

    get(name: string): Tool | undefined {
      return tools.get(name)?.tool;
    },

    getAll(): Tool[] {
      return Array.from(tools.values()).map((r) => r.tool);
    },

    getEnabled(): Tool[] {
      return Array.from(tools.values())
        .filter((r) => r.enabled)
        .map((r) => r.tool);
    },
  };
}
```

### 注册来源

工具通过三种来源注册：

- `builtin` — 系统内置工具，启动时自动注册
- `mcp` — 通过 MCP 协议从外部服务器发现
- `skill` — 动态加载的 skill 包声明的工具

## 内置工具清单

| 工具名称 | 只读 | 并发安全 | 描述 |
|----------|------|----------|------|
| `read` | ✅ | ✅ | 读取文件内容 |
| `write` | ❌ | ❌ | 写入/覆盖文件 |
| `edit` | ❌ | ❌ | 精确字符串替换编辑 |
| `bash` | ❌ | ❌ | 执行 shell 命令 |
| `glob` | ✅ | ✅ | 文件模式匹配搜索 |
| `grep` | ✅ | ✅ | 文件内容正则搜索 |
| `web_fetch` | ✅ | ✅ | HTTP 抓取 |
| `sub_agent` | ❌ | ❌ | 派生子 agent |

### 内置工具定义示例

```typescript
// read 工具定义
const readTool: Tool<{ path: string; offset?: number; limit?: number }> = {
  name: 'read',
  description: '读取文件内容，支持偏移量和行数限制',
  parameters: z.object({
    path: z.string(),
    offset: z.number().int().positive().optional(),
    limit: z.number().int().max(2000).optional(),
  }),
  isReadOnly: true,
  isConcurrencySafe: true,

  validateInput(input) {
    if (!input.path.startsWith('/')) {
      return { success: false, error: '路径必须是绝对路径' };
    }
    return { success: true };
  },

  async execute(input, context) {
    const content = await fs.readFile(input.path, 'utf-8');
    const lines = content.split('\n');
    const start = input.offset ?? 1;
    const end = input.limit ? start + input.limit : lines.length;
    return lines.slice(start - 1, end).join('\n');
  },
};
```

```typescript
// bash 工具定义 — 默认不安全
const bashTool: Tool<{ command: string; workdir?: string }> = {
  name: 'bash',
  description: '在 shell 中执行命令',
  parameters: z.object({
    command: z.string(),
    workdir: z.string().optional(),
    timeout: z.number().optional(),
  }),
  isReadOnly: false,
  isConcurrencySafe: false,

  isDestructive(input) {
    const destructive = ['rm', 'dd', 'mkfs', '>', '|'];
    return destructive.some((d) => input.command.includes(d));
  },

  async execute(input, context) {
    const { exec } = await import('child_process');
    return new Promise((resolve, reject) => {
      exec(input.command, {
        cwd: input.workdir ?? context.workingDirectory,
        timeout: input.timeout ?? 30000,
      }, (err, stdout, stderr) => {
        if (err) reject(new Error(stderr));
        else resolve(stdout);
      });
    });
  },
};
```

## 过滤管道

工具在被 agent 调用时经过多层过滤：

```
feature flags → deny rules → permission check → mode filters → execution
```

### 各层职责

1. **Feature flags** — 全局开关，如 `experimental.readLargeFiles`
2. **Deny rules** — 规则引擎中最优先的拒绝规则
3. **Permission check** — `Tool.checkPermissions()` 工具自判断
4. **Mode filters** — 配合权限模式（详见 [权限系统](./permissions.md)）
5. **Execution** — 通过后的实际执行

### 管道实现

```typescript
async function executeTool(
  tool: Tool,
  input: unknown,
  context: ToolContext,
  state: PermissionState
): Promise<{ output: string; isError: boolean }> {
  // 1. Feature flag 检查
  if (!isFeatureEnabled(tool.name)) {
    return { output: `Tool '${tool.name}' is disabled`, isError: true };
  }

  // 2. 输入验证
  const validation = tool.validateInput?.(input) ?? { success: true };
  if (!validation.success) {
    return { output: validation.error!, isError: true };
  }

  // 3. 权限检查
  const decision = await permissionEngine.evaluate(tool, input, state);
  if (!decision.allowed) {
    return { output: decision.reason, isError: true };
  }

  // 4. 大小控制
  const result = await tool.execute(input, context);
  const serialized = typeof result === 'string' ? result : JSON.stringify(result);

  if (tool.maxResultSizeChars && serialized.length > tool.maxResultSizeChars) {
    return handleOversizedResult(tool.name, serialized, tool.maxResultSizeChars);
  }

  return { output: serialized, isError: false };
}
```

## 结果大小控制

大结果自动溢出到磁盘，防止上下文窗口污染：

```typescript
async function handleOversizedResult(
  toolName: string,
  content: string,
  maxChars: number
): Promise<{ output: string; isError: boolean }> {
  const resultDir = path.join(os.tmpdir(), 'rika-agent', 'results');
  await fs.mkdir(resultDir, { recursive: true });

  const filename = `${toolName}-${Date.now()}.json`;
  const filepath = path.join(resultDir, filename);
  await fs.writeFile(filepath, content, 'utf-8');

  return {
    output: `[结果过大 (${content.length} 字符，限制 ${maxChars})，已写入 ${filepath}]`,
    isError: false,
  };
}
```

## 编写自定义工具

实现一个工具只需实现 `Tool` 接口：

```typescript
import { z } from 'zod';
import type { Tool } from '@rika-agent/shared';

const weatherTool: Tool<{ city: string }> = {
  name: 'get_weather',
  description: '获取指定城市的天气信息',
  parameters: z.object({
    city: z.string().min(1, '城市名不能为空'),
  }),
  isReadOnly: true,
  isConcurrencySafe: true,

  async execute(input) {
    const res = await fetch(
      `https://api.weather.com/v1/${encodeURIComponent(input.city)}`
    );
    return res.json();
  },
};

// 注册到注册表
registry.register(weatherTool, 'builtin');
```

工具系统通过 fail-closed 设计、分层过滤管道和结果大小控制，为 agent 提供安全、可预测的外部交互能力。更多关于权限控制请见 [权限系统](./permissions.md)，MCP 扩展见 [MCP 集成](./mcp-integration.md)。
