# Agent 循环

Agent 循环是 rika-agent 的核心。它是一个 **ReAct 模式的 while 循环**，实现为 `AsyncGenerator`。

## 9 步循环

```
步骤 1: 设置决议      — 加载配置、权限模式
步骤 2: 状态初始化     — 消息历史、token 预算
步骤 3: 上下文组装     — system prompt + 消息
步骤 4: 上下文压缩     — 4 层 (Budget→Snip→Micro→Collapse)
步骤 5: 模型调用       — 流式 LLM API
步骤 6: 工具分发       — 解析 tool_use → 查找 Tool
步骤 7: 权限检查       — 7 步管道
步骤 8: 工具执行       — 运行工具，收集结果
步骤 9: 停止检查       — 5 种停止条件 → 循环或终止
```

## 代码示例

```typescript
async function* agentLoop(params: AgentParams) {
  let state = createInitialState(params);
  while (true) {
    // 步骤 3-4: 上下文组装与压缩
    const context = assembleContext(state);
    const compressed = compressContext(context, state.tokenBudget);

    // 步骤 5: 模型调用
    const response = yield* callModel(compressed);

    if (response.stopReason === 'tool_use') {
      // 步骤 6-8: 工具调用、权限检查、执行
      const toolCalls = parseToolCalls(response);
      const decisions = await checkPermissions(toolCalls, state);
      const results = await executeTools(toolCalls, decisions);
      state = appendResults(state, results);
      continue;
    }

    // 步骤 9: 无工具调用 → 完成
    return { reason: 'completed', content: response.text };
  }
}
```

## AsyncGenerator 模式优势

| 特性 | 说明 |
|------|------|
| **自然背压** | Generator 只在 consumer 调用 `.next()` 时才 yield |
| **干净取消** | 通过 `.return()` 和 `AbortSignal` 实现 |
| **类型安全** | 可辨识联合类型 (Discriminated Union) 表示终端状态 |
| **可组合** | `yield*` 委托给子 generator |

## 停止条件

| 原因 | 触发条件 |
|------|----------|
| `completed` | 模型停止使用工具 |
| `max_turns` | 超过最大迭代次数 |
| `token_budget` | Token 预算耗尽 |
| `user_abort` | 用户中断 |
| `error` | 不可恢复的错误 |

## 上下文压缩 4 层策略

| 层级 | 策略 | 触发条件 |
|------|------|----------|
| 1. Budget Reduction | 按比例截断历史 | token > budget |
| 2. Snip | 删除冗余系统消息 | 会话中期 |
| 3. Microcompact | 压缩中间 tool results | >5 轮工具调用 |
| 4. Context Collapse | LLM 总结历史后截断 | 前 3 层不足 |

## 参考

- Claude Code 的 `query.ts` (~1700 行) — 单文件实现整循环
- ReAct: Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models"
