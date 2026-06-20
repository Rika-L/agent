---
title: 与 Claude Code 对比分析
---

# 与 Claude Code 对比分析

## 架构差异

| 维度 | rika-agent | Claude Code |
|------|-----------|-------------|
| 架构模式 | **前后端分离** | **单体 CLI** |
| 进程模型 | 后端 Hono 进程 + CLI 进程 | 单进程运行 |
| 通信协议 | HTTP/SSE（跨进程） | 进程内函数调用 |
| 部署方式 | CLI + 远程后端可选 | 仅 CLI |
| 扩展性 | 后端可独立部署为服务 | 不可作为服务运行 |
| 状态管理 | 共享类型定义，后端持有状态 | 进程内闭包持有状态 |

**前后端分离的优势：**

- 后端可以独立部署为一个服务，支持远程使用
- CLI 崩溃不影响后端会话
- 可在浏览器 Web UI 或其他客户端复用同一后端
- 权限引擎、工具系统等组件无需重复实例化

**单体 CLI 的优势（Claude Code）：**

- 没有网络开销，延迟更低
- 部署简单，单二进制分发
- 无需处理 HTTP 连接管理

## 技术栈差异

| 层面 | rika-agent | Claude Code |
|------|-----------|-------------|
| 前端框架 | Ink（React for CLI） | Ink（React for CLI） |
| 后端框架 | Hono 4.x | 无（单体） |
| 语言 | TypeScript 5.7+ | TypeScript |
| 构建工具 | Vite 8 library mode | esbuild |
| 包管理 | pnpm workspace | npm |
| Monorepo | Turborepo v2 | 内部 monorepo |

## 设计借鉴

以下设计直接借鉴自 Claude Code：

### AsyncGenerator 循环模式

Claude Code 的 `query.ts` 使用 `AsyncGenerator` 作为 Agent 循环的核心抽象。我们采用了相同的模式：

```typescript
async function* createAgentLoop(params): AsyncGenerator<AgentEvent, AgentTerminal, void>
```

原因：这是 TypeScript 中表达**生产-消费流**的最自然方式，详见 [ReAct 循环设计规范](./react-loop-spec)。

### Fail-Closed 工具安全

Claude Code 的 `Tool` 接口声明 `isReadOnly` 和 `isConcurrencySafe` 属性，默认值为 `false`（fail-closed）。我们采用完全相同的模式：

```typescript
export interface Tool<TInput = unknown, TOutput = unknown> {
  name: string;
  description: string;
  parameters: z.ZodSchema<TInput>;
  isReadOnly: boolean;         // 默认 false
  isConcurrencySafe: boolean;  // 默认 false
  // ...
}
```

忘记声明安全属性的工具获得最安全的行为，而非最开放的行为。

### 7 步权限管道

Claude Code 使用 7 步权限检查流程。我们复刻了此管道设计，并定义了兼容的权限模式：

步骤：`工具注册 → 内置规则 → 项目规则 → 用户规则 → 策略规则 → AutoClassifier → 最终裁决`

6 种权限模式：`default` / `acceptEdits` / `plan` / `auto` / `dontAsk` / `bypassPermissions`

### Partition-Sort 工具调度

Claude Code 按照工具的只读属性和并发安全属性进行分区排序：只读工具并行执行，写入工具串行执行，冲突工具等待前序完成。该机制在 `tool-system` 包中实现。

## 设计差异（及理由）

### 1. 前后端分离 vs 单体 CLI

**我们的选择：前后端分离**

理由：我们希望 rika-agent 不仅是一个 CLI 工具，更是一个可编程的 Agent 服务。前后端分离允许：

- 社区开发 Web UI、VS Code 扩展、Slack Bot 等不同前端
- 企业将后端部署为内部服务，统一管控权限和审计日志
- 后端可以横向扩展处理多个会话

### 2. Hono 后端 vs 无后端

**我们的选择：Hono 4.x**

理由：Hono 轻量（零依赖核心约 14KB）、TypeScript 原生、支持多运行时（Node.js / Deno / Bun）。不需要 Express 的重量级生态，但比 raw HTTP Server 提供了必要的路由和中间件抽象。

### 3. 显式权限引擎 vs 内联检查

**我们的选择：独立 `permission-engine` 包**

理由：将权限逻辑从循环和工具中抽离，形成可审计、可测试的独立模块。权限规则可以来自项目配置、用户设置或组织策略，并在一个管道中统一裁决。

### 4. MCP 客户端 vs 局部协议

**我们的选择：完整 MCP 客户端实现**

理由：通过支持 Model Context Protocol 标准，rika-agent 可以接入任意 MCP 兼容的工具服务器，获得远超内置工具集的可扩展能力。

## 路线图对比

| 阶段 | rika-agent | Claude Code |
|------|-----------|-------------|
| 当前状态 | 架构规划 + 包骨架 | 成熟产品 |
| 短期 | 实现 LLM 集成、完善工具系统 | 迭代优化 |
| 中期 | MCP 生态接入、Web UI | — |
| 长期 | 多 Agent 协作、Skill 市场 | — |
| 开源 | **完全开源** | 闭源（仅 CLI 可用） |

**核心差异**：Claude Code 是 Anthropic 的闭源商业产品，而 rika-agent 是完全开源的项目，社区可以自由贡献、审计、定制和分发。
