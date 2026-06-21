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

### LLMResponse

Provider 层返回的标准化响应类型。

```typescript
export interface LLMResponse {
  content: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    input: Record<string, unknown>;
  }>;
  finishReason: 'stop' | 'tool_use' | 'error';
  usage?: { promptTokens: number; completionTokens: number };
}
```

| 属性 | 类型 | 说明 |
|------|------|------|
| `content` | `string` | 模型生成的文本内容 |
| `toolCalls` | `Array` | 模型请求的工具调用列表 |
| `finishReason` | `'stop' \| 'tool_use' \| 'error'` | 结束原因 |
| `usage` | `object` (可选) | Token 用量（Provider 返回时可用） |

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
| `token_budget` | 消耗超过 token 预算 |
| `user_abort` | 通过 `AbortSignal` 手动取消 |
| `error` | 运行时错误（LLM 返回空响应等，已重试仍失败） |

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

## Token 用量追踪

Agent 循环在每次 LLM 调用后累积 token 用量，并在 `done` 事件中返回。

### 累积逻辑

```typescript
// react-loop.ts — 每次 LLM 调用后累积
if (response.usage) {
  totalInputTokens += response.usage.promptTokens;
  totalOutputTokens += response.usage.completionTokens;
}

// done 事件携带累计用量
yield {
  type: 'done',
  content: response.content,
  usage: {
    inputTokens: totalInputTokens,
    outputTokens: totalOutputTokens,
    totalTokens: totalInputTokens + totalOutputTokens,
  },
};
```

### TokenBudget 类型

```typescript
export interface TokenBudget {
  maxInputTokens: number;
  maxOutputTokens: number;
  currentInput: number;
  currentOutput: number;
}
```

### 前端追踪

`useAgent` hook 在收到 `done` 事件后更新 token 用量并估算成本：

```typescript
// useAgent.ts — done 事件处理
case 'done': {
  if (event.usage) {
    const usage = { input: event.usage.inputTokens, output: event.usage.outputTokens };
    setTokenUsage(usage);
    updateSessionTokens(currentSessionId, usage);
    const c = estimateCost(settings.model, event.usage.inputTokens, event.usage.outputTokens);
    setCost((prev) => prev + c);
  }
  break;
}
```

### Cost 估算

`cost-calc.ts` 维护各模型的单价表（每 1K token 的 USD 价格）：

```typescript
const RATES: Record<string, { input: number; output: number }> = {
  'gpt-4.1':              { input: 0.01,    output: 0.03 },
  'gpt-4.1-mini':         { input: 0.004,   output: 0.016 },
  'gpt-4o-mini':          { input: 0.00015, output: 0.0006 },
  'deepseek-v4-flash':    { input: 0.0003,  output: 0.0012 },
  'deepseek-v4-pro':      { input: 0.002,   output: 0.008 },
  'claude-sonnet-4-6':    { input: 0.003,   output: 0.015 },
  'claude-opus-4-8':      { input: 0.005,   output: 0.025 },
  'claude-haiku-4-5':     { input: 0.001,   output: 0.005 },
};
```

API 成本在 CLI 的 StatusBar 和 /context 命令中实时显示。

## 错误恢复

Agent 循环内置自动重试机制，应对 LLM 调用失败等临时故障。

### 重试策略

```typescript
// react-loop.ts — 错误重试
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
```

- **MAX_RETRIES**: 2 次（最多重试 2 次后放弃）
- **重试条件**: `finishReason === 'error'`
- **重试动作**: 移除刚添加的 assistant 消息（避免错误消息污染对话历史），重新进入 LLM 调用
- **放弃**: 超过重试次数后 yield `error` 事件并以 `AgentTerminal.error` 终止

### 中断机制

通过 `AbortSignal` 实现外部取消：

```typescript
// 传入 AbortSignal
signal: AbortSignal.timeout?.(30_000),

// 循环内检查
if (signal?.aborted) {
  return { reason: 'user_abort' };
}
```

前端通过 `POST /interrupt` 路由中断当前生成：

```typescript
agentRoutes.post('/interrupt', (c) => {
  agentService.interrupt();
  return c.json({ status: 'interrupted' });
});
```

## Provider 接口

`@rika-agent/agent-engine` 提供统一的 LLM Provider 抽象层，支持 OpenAI、Anthropic、DeepSeek 等多模型提供商。

### LLMProvider 接口

```typescript
export interface LLMProvider {
  generate(messages: Message[], tools: Tool[], config: ProviderConfig): Promise<LLMResponse>;
}
```

单方法设计 — 所有 Provider 只需实现 `generate()`，接收标准输入，返回标准输出。

### ProviderConfig

```typescript
export interface ProviderConfig {
  apiKey: string;
  baseUrl?: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
  reasoningDepth?: number;
}
```

| 属性 | 说明 |
|------|------|
| `apiKey` | API 密钥 |
| `baseUrl` | 自定义端点 URL（用于代理或兼容 API） |
| `model` | 模型标识（如 `claude-sonnet-4-20250514`） |
| `temperature` | 温度参数 0-1 |
| `maxTokens` | 最大输出 token 数 |
| `reasoningDepth` | 推理深度 0-4（映射到各 Provider 的 effort 参数） |

### createProvider 工厂

```typescript
export function createProvider(provider: string): LLMProvider {
  switch (provider) {
    case 'anthropic':
      return createAnthropicProvider();
    case 'openai':
      return createOpenAIProvider();
    case 'deepseek':
      return createOpenAIProvider(); // 复用 OpenAI 兼容 API
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}
```

Fail-Closed 设计 — 未知 provider 名直接抛错。

### 当前实现

| Provider | 实现 | AI SDK | 测试数 |
|----------|------|--------|--------|
| **OpenAI** | `createOpenAIProvider()` — 使用 `@ai-sdk/openai` | v6 | 31 |
| **Anthropic** | `createAnthropicProvider()` — 使用 `@ai-sdk/anthropic` | v6 | 20 |
| **DeepSeek** | 复用 OpenAI Provider（兼容 API） | — | 5 |

### 推理深度映射

`reasoningDepth` (0-4) 转换为各 Provider 的 `reasoningEffort` 参数：

| Depth | 级别 | OpenAI | Anthropic | DeepSeek |
|-------|------|--------|-----------|----------|
| 0 | 关闭 | 不传递 | 不传递 | 不传递 |
| 1 | 低 | `low` | — | — |
| 2 | 中 | `medium` | — | — |
| 3 | 高 | `high` | — | — |
| 4 | 深度思考 | `xhigh` | — | — |

### Provider 注册扩展

新增 Provider 只需实现 `LLMProvider` 接口并在 `createProvider()` 中添加 case：

```typescript
// 1. 实现接口
const myProvider: LLMProvider = {
  async generate(messages, tools, config) {
    // 调用自定义 LLM API
    return { content, toolCalls, finishReason, usage };
  },
};

// 2. 注册到工厂
export function createProvider(provider: string): LLMProvider {
  switch (provider) {
    // ... 已有 case
    case 'my-custom':
      return myProvider;
    default:
      throw new Error(`Unknown provider: ${provider}`);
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
