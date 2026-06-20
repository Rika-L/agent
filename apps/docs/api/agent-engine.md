---
title: Agent Engine API
---

# Agent Engine API

`@rika-agent/agent-engine` 是 ReAct Agent 循环的核心实现，基于 AsyncGenerator 模式提供类型安全的流式执行环境。

## 导入

```typescript
import { createAgentLoop } from '@rika-agent/agent-engine';
import type { AgentParams, AgentLoop } from '@rika-agent/agent-engine';
import type { AgentEvent, AgentTerminal } from '@rika-agent/shared';
```

## 类型定义

### AgentParams

Agent 循环初始化所需的所有参数。

```typescript
export interface AgentParams {
  /** LLM 模型配置 */
  config: AgentConfig;

  /** 可用工具列表 */
  tools: Tool[];

  /** 初始对话消息 */
  initialMessages?: Message[];

  /** 取消信号 */
  signal?: AbortSignal;
}
```

| 属性 | 类型 | 说明 |
|------|------|------|
| `config` | `AgentConfig` | 模型、提供商、token 预算等 |
| `tools` | `Tool[]` | 工具注册表中的可用工具 |
| `initialMessages` | `Message[]` (可选) | 预设初始对话上下文 |
| `signal` | `AbortSignal` (可选) | 用于外部取消的 AbortSignal |

### AgentConfig

```typescript
export interface AgentConfig {
  model: string;
  provider: string;
  maxTokens: number;
  systemPrompt: string;
  temperature?: number;
}
```

### AgentState

```typescript
export interface AgentState {
  sessionId: string;
  messages: Message[];
  tokenBudget: TokenBudget;
  config: AgentConfig;
  turnCount: number;
  metadata: Record<string, unknown>;
}
```

### AgentLoop

将 AsyncGenerator 与当前状态绑定在一起的包装类型。

```typescript
export interface AgentLoop {
  /** AsyncGenerator，yield AgentEvent，return AgentTerminal */
  generator: AsyncGenerator<AgentEvent, AgentTerminal, void>;

  /** 当前 Agent 快照状态 */
  state: AgentState;
}
```

通过 `generator` 消费事件流，同时通过 `state` 随时检查 Agent 的内部状态（消息历史、token 用量、轮次计数等）。

### AgentEvent

可辨识联合类型，描述 Agent 执行过程中发出的所有事件。

```typescript
export type AgentEvent =
  | { type: 'text_delta'; content: string }
  | { type: 'tool_use'; toolCall: ToolCall }
  | { type: 'tool_result'; toolCallId: string; result: ToolResult }
  | { type: 'error'; message: string }
  | { type: 'done'; content: string };
```

| 变体 | 触发时机 | 负载 |
|------|----------|------|
| `text_delta` | 模型生成文本片段 | `content: string` |
| `tool_use` | 模型决定调用工具 | `toolCall: ToolCall` |
| `tool_result` | 工具执行完毕 | `toolCallId`, `result: ToolResult` |
| `error` | 发生不可恢复错误 | `message: string` |
| `done` | Agent 正常完成（无工具调用） | `content: string` |

### ToolCall / ToolResult

```typescript
export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResult {
  output: unknown;
  isError: boolean;
  durationMs: number;
}
```

### AgentTerminal

AsyncGenerator 的 `return` 值，描述 Agent 停止的原因。

```typescript
export type AgentTerminal =
  | { reason: 'completed'; content: string }
  | { reason: 'max_turns'; turns: number }
  | { reason: 'token_budget'; consumed: number }
  | { reason: 'user_abort' }
  | { reason: 'error'; error: Error };
```

| 停止原因 | 含义 |
|----------|------|
| `completed` | Agent 正常完成，无待处理工具调用 |
| `max_turns` | 达到 `maxTokens` 轮次上限 |
| `token_budget` | 消耗超过 token 预算（尚未实现完整跟踪） |
| `user_abort` | 通过 `AbortSignal` 手动取消 |
| `error` | 运行时错误（模型返回空响应等） |

### StopCondition

```typescript
export type StopCondition = AgentTerminal['reason'];
```

## createAgentLoop()

创建并启动一个 ReAct Agent 循环。

```typescript
export async function* createAgentLoop(
  params: AgentParams
): AsyncGenerator<AgentEvent, AgentTerminal, void>
```

### 执行流程

1. **初始化** — 设置消息列表、轮次计数器，yield `text_delta` 确认启动
2. **停止检查** — 检查 `AbortSignal` 和最大轮次限制
3. **上下文组装** — 将对话历史与 system prompt 合并（压缩策略在此介入）
4. **模型调用** — 调用 LLM 获取响应（当前为桩代码）
5. **解析工具调用** — 从模型响应中提取 `tool_calls`
6. **无工具 → 完成** — 若响应不含工具调用，yield `done` 并以 `completed` 终止
7. **执行工具** — 遍历每个工具调用，yield `tool_use` → 执行 → yield `tool_result`
8. **循环** — `turnCount++`，返回步骤 2

### 使用示例

```typescript
import { createAgentLoop } from '@rika-agent/agent-engine';
import type { AgentEvent, AgentTerminal } from '@rika-agent/shared';

const agent = createAgentLoop({
  config: {
    model: 'gpt-4o',
    provider: 'openai',
    maxTokens: 50,
    systemPrompt: '你是一个 AI 编程助手。',
  },
  tools: [
    /* 注册的工具 */
  ],
  initialMessages: [
    { id: '1', role: 'user', content: '帮我搜索文件', createdAt: new Date() },
  ],
  signal: AbortSignal.timeout?.(30_000), // 30 秒超时（Node 20+）
});

let terminal: AgentTerminal | undefined;

for await (const event of agent) {
  switch (event.type) {
    case 'text_delta':
      process.stdout.write(event.content);
      break;
    case 'tool_use':
      console.log(`\n🔧 调用工具: ${event.toolCall.name}`);
      break;
    case 'tool_result':
      console.log(`  结果: ${JSON.stringify(event.result.output).slice(0, 200)}`);
      break;
    case 'error':
      console.error(`\n❌ 错误: ${event.message}`);
      break;
    case 'done':
      console.log(`\n✅ 完成`);
      break;
  }
}
```

### 处理终端状态

```typescript
// 使用 return() 提前终止（相当于 user_abort）
agent.return?.();

// 检查终止原因
if (terminal) {
  switch (terminal.reason) {
    case 'completed':
      console.log(`正常完成，内容长度: ${terminal.content.length}`);
      break;
    case 'max_turns':
      console.warn(`达到最大轮次: ${terminal.turns}`);
      break;
    case 'error':
      console.error(`异常终止: ${terminal.error.message}`);
      break;
  }
}
```

## 上下文压缩策略

Agent 在调用模型前通过 `assembleContext()` 压缩消息历史。当前为桩代码，预留以下 4 层策略接口：

| 层级 | 策略 | 说明 |
|------|------|------|
| L1 | **滑动窗口** | 保留最近 N 轮对话，丢弃最早的历史 |
| L2 | **摘要压缩** | 对早期对话进行 LLM 摘要，用摘要替代原始内容 |
| L3 | **Token 预算裁剪** | 根据 `tokenBudget` 的剩余额度，按优先级丢弃低价值消息 |
| L4 | **结构化压缩** | 将 `tool_result` 的大体量输出（文件内容等）替换为摘要索引 |

未来实现将按此优先级依次尝试，直到消息大小符合模型上下文窗口。

## 设计要点

- **AsyncGenerator 模式** — 自然背压（yield 暂停直到消费者调用 `.next()`），通过 `return()` 实现干净取消
- **纯逻辑，无 I/O** — Agent 循环不直接执行任何 I/O 操作；工具执行、模型调用均由外层注入
- **可组合** — 可与任何传输层（stdio、HTTP、WebSocket）组合
- **Fail-Closed** — 工具未找到时 yield 错误结果而非崩溃
