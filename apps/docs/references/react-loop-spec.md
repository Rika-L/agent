---
title: ReAct 循环设计规范
---

# ReAct 循环设计规范

## 设计模式：AsyncGenerator

核心 Agent 循环采用 **AsyncGenerator** 模式，其类型签名为：

```typescript
async function* createAgentLoop(
  params: AgentParams
): AsyncGenerator<AgentEvent, AgentTerminal, void>
```

- `yield` 表达式发出 `AgentEvent`（文本增量、工具调用、工具结果、错误、完成信号）
- `return` 语句终止循环并返回 `AgentTerminal`（可辨识联合类型，标记终止原因）
- 消费者通过 `for await...of` 消费事件流，也可通过 `generator.return()` 主动中止

详见 `packages/agent-engine/src/react-loop.ts`。

## 为什么选择 AsyncGenerator

### 自然背压

`yield` 暂停生成器执行直到消费者调用 `.next()`。当 UI 渲染慢于 LLM 输出时，背压自动传播到模型调用层，无需手动节流或缓冲区管理。这是 Pull 模型对比传统 Push 模型（EventEmitter / callback）的核心优势。

### 清晰取消

`asyncGenerator.return(reason)` 立即注入一个 `return` 语句到生成器内部，触发所有 `finally` 块执行。对比 `AbortController` 需要手动传播信号并在每个轮次检查 `signal.aborted`，AsyncGenerator 的取消路径是语言内置的。

```typescript
// 取消示例
const agent = createAgentLoop(params);
setTimeout(() => agent.return!(undefined), 5000); // 5s 超时
```

### 类型安全终端状态

`AgentTerminal` 是可辨识联合类型（discriminated union），TypeScript 会穷举检查所有终止分支：

```typescript
export type AgentTerminal =
  | { reason: 'completed'; content: string }
  | { reason: 'max_turns'; turns: number }
  | { reason: 'token_budget'; consumed: number }
  | { reason: 'user_abort' }
  | { reason: 'error'; error: Error };
```

消费者通过 `switch (terminal.reason)` 穷举处理，编译器确保无遗漏。

### `yield*` 可组合

AsyncGenerator 可通过 `yield*` 委托给子生成器，自然支持以下组合模式：

```typescript
async function* subTask(): AsyncGenerator<AgentEvent, string, void> {
  yield { type: 'text_delta', content: 'processing...' };
  return 'result';
}

// 父循环委托给子任务
const result = yield* subTask(); // result = 'result'
```

这使得工具执行、权限审批、子代理调用都可以作为独立的生成器组合到主循环中。

## 与 Claude Code query.ts 的对比参考

| 维度 | rika-agent (`react-loop.ts`) | Claude Code (`query.ts`) |
|------|------|------|
| 文件大小 | ~115 行（含桩代码） | ~1700 行 |
| 循环模式 | 纯 AsyncGenerator | AsyncGenerator + 复杂上下文管理 |
| 错误处理 | return typed terminal | throw + catch |
| 工具调用 | 单层遍历，同步执行 | partition-sort 调度 |
| 权限检查 | 委托外部引擎 | 内联检查 |
| 上下文压缩 | 4 层策略（设计中） | Budget→Snip→Micro→Collapse |
| 模块化 | 引擎纯逻辑，无 I/O | 与 Claude API、文件系统紧耦合 |

Claude Code 的 `query.ts` 是单一文件承载了循环逻辑、上下文管理、工具调度等全部职责，而 rika-agent 将其拆分为独立包（`agent-engine`、`tool-system`、`permission-engine`），每个包有明确的接口边界。

## 循环逻辑伪代码

```
async function* createAgentLoop(params):
  turnCount = 0
  messages = initialMessages

  yield { type: 'text_delta', content: '初始化完成\n' }

  while true:
    // 检查停止条件
    if signal.aborted          → return { reason: 'user_abort' }
    if turnCount >= maxTokens  → return { reason: 'max_turns', turns: turnCount }

    // 组装上下文
    context = assembleContext(messages, systemPrompt)

    // 调用模型
    response = await callModel(context, config)
    if response 为空 → return { reason: 'error', error: '模型无响应' }

    yield { type: 'text_delta', content: response.content }

    // 解析工具调用
    toolCalls = parseToolCalls(response)
    if toolCalls 为空 →
      yield { type: 'done', content: response.content }
      return { reason: 'completed', content: response.content }

    // 执行每个工具
    for toolCall in toolCalls:
      yield { type: 'tool_use', toolCall }
      tool = registry.find(toolCall.name)
      if tool 不存在 → yield tool_error; continue

      // 权限检查
      decision = await permissionEngine.check(toolCall)
      if denied → yield tool_denied; continue

      // 执行
      result = await tool.execute(toolCall.input)
      yield { type: 'tool_result', toolCallId, result }

    turnCount++
```

## 停止条件详解

| 终止原因 | 触发条件 | 示例场景 |
|---------|---------|---------|
| `completed` | 模型响应不含工具调用 | 用户提问"什么是 TypeScript"，模型直接回答 |
| `max_turns` | `turnCount >= config.maxTokens` | 工具调用链过长，防止无限循环 |
| `token_budget` | 上下文令牌已耗尽预算 | 长对话超出模型窗口限制 |
| `user_abort` | `signal.aborted` 为 true | 用户按 Ctrl+C 或 UI 点击取消 |
| `error` | 模型返回空响应或不可恢复错误 | API 密钥过期、网络断开 |

注意：当前实现（`react-loop.ts`）包含 `max_turns` 和 `user_abort` 检查；`token_budget` 检查计划在上下文压缩模块接入后添加。

## 相关论文引用

> **ReAct: Synergizing Reasoning and Acting in Language Models**
>
> Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan, Yuan Cao
>
> *arXiv preprint arXiv:2210.03629 (2022)*
>
> 核心思想：交错生成推理轨迹（Reasoning）和动作（Acting），让 LLM 能够通过推理指导行动，并通过观察环境反馈来修正推理。
>
> 在 rika-agent 中的实现：每个循环轮次包含**思考 → 行动 → 观察**三个子步骤。思考部分隐式包含在模型响应中，行动通过工具调用表达，观察来自工具执行结果。
