# rika-agent — 技术方案白皮书

> **项目代号**: rika-agent  
> **定位**: 类 Claude Code 的 AI 编程助手，开源、可扩展、前后端分离  
> **日期**: 2026-06-20  
> **版本**: v0.1 (提案)

---

## 目录

1. [项目概述](#1-项目概述)
2. [核心架构](#2-核心架构)
3. [技术栈选型](#3-技术栈选型)
4. [Monorepo 结构](#4-monorepo-结构)
5. [核心组件设计](#5-核心组件设计)
6. [开发路线图](#6-开发路线图)
7. [分阶段实施计划](#7-分阶段实施计划)
8. [参考与致敬](#8-参考与致敬)

---

## 1. 项目概述

### 1.1 愿景

构建一个**开源的、可扩展的 AI 编程助手**，核心能力对标 Claude Code，但采用**前后端分离**架构，支持：

- **TUI 终端界面**（Ink React）作为默认交互入口，后续可扩展 Web UI
- **Hono 后端**提供 REST + WebSocket API，支持远程/多客户端
- **ReAct 循环**驱动的 Agent 引擎
- **完整工具系统**（40+ 内置工具）+ MCP 协议扩展
- **分级权限管理**（deny → ask → allow → auto-classifier）
- **Skill 插件系统**（动态加载能力包）
- **LLM 维护的 VitePress 文档站**

### 1.2 设计原则

| 原则 | 说明 |
|------|------|
| **KISS** | 核心循环不要超过 2000 行，每层职责单一 |
| **Fail-Closed** | 默认拒绝，显式放行（安全第一） |
| **Composability** | 所有组件可独立使用、可替换 |
| **LLM-Native** | 文档、知识库由 LLM 自主维护（参考 Karpathy Wiki） |
| **Monorepo Discipline** | 严格模块边界，package.json exports 即 API 契约 |

### 1.3 参考 Karpathy 三层架构

受 Andrej Karpathy 的 [LLM Wiki 模式](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) 启发，整个项目的知识管理采用三层架构：

```
┌──────────────────────────────────────────────┐
│  Layer 3: SCHEMA                              │
│  AGENTS.md — 告诉 LLM 项目的结构、约定、工作流   │
│  LLM 据此自主维护文档和知识库                    │
├──────────────────────────────────────────────┤
│  Layer 2: WIKI (docs/)                        │
│  VitePress 文档站，由 LLM 创建、更新、维护        │
│  架构决策、API 文档、使用指南全部在此              │
├──────────────────────────────────────────────┤
│  Layer 1: RAW SOURCES                         │
│  代码、spec、外部参考（不可变，LLM 只读）         │
└──────────────────────────────────────────────┘
```

---

## 2. 核心架构

### 2.1 整体架构图

```
┌─────────────────────────────────────────────────────────┐
│                    MONOREPO (pnpm + Turbo)               │
│                                                         │
│  ┌──────────────┐    ┌──────────────┐    ┌───────────┐  │
│  │  apps/cli     │    │ apps/backend │    │ apps/docs │  │
│  │  (Ink TUI)    │◄──►│ (Hono API)   │    │(VitePress)│  │
│  │  React/Ink    │    │ + WebSocket  │    │  LLM-     │  │
│  │  Components   │    │  SSE Stream  │    │  maintained│  │
│  └──────┬───────┘    └──────┬───────┘    └───────────┘  │
│         │                   │                            │
│         └───────────────────┘                            │
│                     │ HTTP/WS                            │
│                     ▼                                    │
│  ┌────────────────────────────────────────────────────┐  │
│  │              packages/ (Shared Libraries)           │  │
│  │                                                    │  │
│  │  ┌──────────┐ ┌────────────┐ ┌──────────────────┐  │  │
│  │  │ shared   │ │agent-engine│ │  tool-system     │  │  │
│  │  │ types    │ │ ReAct Loop │ │  Tool Interface  │  │  │
│  │  │ utils    │ │ Context    │ │  Registry        │  │  │
│  │  │          │ │ Compressor │ │  Built-in Tools  │  │  │
│  │  └──────────┘ └────────────┘ └──────────────────┘  │  │
│  │                                                    │  │
│  │  ┌──────────────┐ ┌─────────────────┐             │  │
│  │  │ mcp-client   │ │ permission-     │             │  │
│  │  │ JSON-RPC 2.0 │ │ engine          │             │  │
│  │  │ Stdio/SSE    │ │ deny→ask→allow  │             │  │
│  │  │ Transport    │ │ auto-classifier │             │  │
│  │  └──────────────┘ └─────────────────┘             │  │
│  └────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### 2.2 Agent 循环 (ReAct Loop) — 心脏

核心 agent 循环参考 Claude Code 的设计，采用 **AsyncGenerator** 模式：

```
user_input
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│  1. Settings Resolution      — 加载会话配置、权限模式         │
│  2. State Initialization     — 初始化消息历史、token 预算     │
│  3. Context Assembly         — 组装 system prompt + 消息     │
│  4. Context Compression      — Budget Reduction → Snip       │
│                              → Microcompact → Context Collapse│
│  5. Model Call               — 流式调用 LLM API               │
│  6. Tool Dispatch            — 解析 tool_use, 分发给对应 Tool │
│  7. Permission Gate          — 7 步权限管道 (deny→ask→allow) │
│  8. Tool Execution           — 并发/串行执行 tool             │
│  9. Stop Condition Check     — 5 种停止条件                   │
│                              ↻ (回到步骤 3)                  │
└─────────────────────────────────────────────────────────────┘
    │
    ▼
terminal_reason (discriminated union)
```

**停止条件**：
- `completed` — 模型不再调用工具
- `max_turns` — 达到最大轮次
- `token_budget` — token 预算耗尽
- `user_abort` — 用户中断
- `error` — 不可恢复错误

### 2.3 数据流

```
CLI Input → agent-engine (ReAct Loop)
                │
                ├─► LLM API (streaming)
                │       │
                │       ├── text_delta ──► TUI render (stream)
                │       ├── tool_use  ──► Tool Registry
                │       │                   │
                │       │            ┌──────┴──────┐
                │       │            │ Permission  │
                │       │            │  Gate       │
                │       │            └──────┬──────┘
                │       │                   │
                │       │            ┌──────┴──────┐
                │       │            │  Execution  │
                │       │            │  (Tool.run) │
                │       │            └──────┬──────┘
                │       │                   │
                │       └── tool_result ────┘ (inject back)
                │
                └─► State Update → next iteration
```

---

## 3. 技术栈选型

### 3.1 选型总览

| 层 | 技术 | 选型理由 |
|----|------|----------|
| **包管理** | pnpm (10+) | 严格依赖隔离，workspace protocol，catalog 集中版本管理 |
| **Monorepo** | Turborepo (2.x) | 并行构建缓存，`tasks` 管道，依赖图自动排序 |
| **语言** | TypeScript (5.7+) | 全栈类型安全，社区生态 |
| **TUI 前端** | Ink (React for CLI) | Claude Code 同款，Yoga Flexbox 布局，组件化 |
| **后端框架** | Hono (4.x) | 极致轻量，TypeScript RPC 类型推断，多运行时 |
| **Agent 循环** | 自研 @rika-agent/agent-engine | AsyncGenerator 模式，可组合 |
| **工具系统** | 自研 @rika-agent/tool-system | 统一 Tool 接口，fail-closed 默认值 |
| **MCP** | 自研 @rika-agent/mcp-client | JSON-RPC 2.0，Stdio/SSE 传输 |
| **权限管理** | 自研 @rika-agent/permission-engine | 7 步管道，规则优先级，auto-classifier |
| **文档站** | VitePress | Vue 驱动的静态站点，Markdown 原生，适合 LLM 维护 |
| **运行时** | Node.js 20+ / Bun | Hono 多运行时支持 |
| **构建工具** | Vite 8 (library mode) | 快速 HMR, `vite-plugin-dts` 自动生成 `.d.ts` |
| **包构建** | vite build | 替代 tsc，library mode + ESM 输出 |
| **AI SDK** | AI SDK / 直接调用 | 流式 LLM 调用 |

### 3.2 TUI 方案对比

| 方案 | 优点 | 缺点 | 推荐场景 |
|------|------|------|----------|
| **Ink v7.1** | React 生态，Claude Code 验证，社区大 | 性能开销，全屏模式 | ✅ **首选** |
| **Silvery** | 3-27x 更快，纯 TS，Ink 兼容 API | 新项目，生态较小 | 后续性能优化时迁移 |
| **Blessed** | 成熟，功能丰富 | 非 React，维护状态不明 | ❌ 不推荐 |

**结论**: 初版使用 Ink，架构上做好抽象，后续可无缝切换。

---

## 4. Monorepo 结构

### 4.1 目录树

```
agent/
├── .gitignore
├── .npmrc                          # shamefully-hoist=false
├── pnpm-workspace.yaml             # 工作空间定义
├── turbo.json                      # Turborepo v2 任务管道
├── package.json                    # 根配置 (private: true)
├── tsconfig.json                   # 根 TypeScript 配置
├── AGENTS.md                       # LLM 指令文件 (Schema层)
├── TECHNICAL_PROPOSAL.md           # 本提案
│
├── apps/
│   ├── cli/                        # TUI 客户端 (Ink React)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.tsx           # 入口
│   │       ├── components/         # UI 组件
│   │       │   ├── App.tsx
│   │       │   ├── ChatPanel.tsx   # 对话面板
│   │       │   ├── ToolCallView.tsx# 工具调用视图
│   │       │   ├── StatusBar.tsx   # 状态栏
│   │       │   └── InputBar.tsx    # 输入栏
│   │       ├── hooks/              # React Hooks
│   │       │   ├── useAgent.ts     # 连接 agent loop
│   │       │   └── usePermissions.ts
│   │       └── lib/
│   │           └── client.ts       # Backend API 客户端
│   │
│   ├── backend/                    # Hono API 服务
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts            # 入口 + serve
│   │       ├── config.ts           # 配置管理
│   │       ├── routes/
│   │       │   ├── agent.ts        # Agent 会话 API
│   │       │   ├── tools.ts        # 工具管理 API
│   │       │   ├── mcp.ts          # MCP 服务器管理
│   │       │   ├── permissions.ts  # 权限规则 API
│   │       │   └── session.ts      # 会话管理 API
│   │       ├── middleware/
│   │       │   ├── auth.ts         # 认证中间件
│   │       │   └── error.ts        # 全局错误处理
│   │       └── services/
│   │           ├── agent-service.ts      # Agent 编排
│   │           ├── tool-executor.ts      # 工具执行
│   │           ├── permission-service.ts # 权限决策
│   │           ├── mcp-gateway.ts        # MCP 网关
│   │           └── skill-manager.ts      # Skill 管理
│   │
│   └── docs/                       # VitePress 文档站
│       ├── package.json
│       ├── .vitepress/
│       │   └── config.ts           # VitePress 配置
│       ├── index.md                # 首页
│       ├── guide/
│       │   ├── getting-started.md
│       │   ├── architecture.md
│       │   └── agent-loop.md
│       ├── api/                    # API 文档
│       └── references/             # 参考资料
│
├── packages/
│   ├── shared/                     # 共享类型 & 工具
│   │   ├── package.json              # @rika-agent/shared
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── types/
│   │       │   ├── agent.ts        # Agent 类型定义
│   │       │   ├── tool.ts         # Tool 接口
│   │       │   ├── message.ts      # 消息类型
│   │       │   └── permission.ts   # 权限类型
│   │       └── utils/
│   │           └── helpers.ts
│   │
│   ├── agent-engine/               # 纯 Agent 循环 (无 I/O)
│   │   ├── package.json              # @rika-agent/agent-engine
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── react-loop.ts       # AsyncGenerator ReAct 循环
│   │       ├── context.ts          # 上下文组装
│   │       ├── compress.ts         # 4 层上下文压缩
│   │       └── types.ts
│   │
│   ├── tool-system/                # 工具抽象层
│   │   ├── package.json              # @rika-agent/tool-system
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── registry.ts         # 工具注册表
│   │       ├── interface.ts        # Tool 接口 (30+ 方法)
│   │       └── built-in/           # 内置工具
│   │           ├── read-file.ts
│   │           ├── write-file.ts
│   │           ├── bash.ts
│   │           ├── web-fetch.ts
│   │           └── search.ts
│   │
│   ├── mcp-client/                 # MCP 协议客户端
│   │   ├── package.json              # @rika-agent/mcp-client
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── session.ts          # MCP 会话管理
│   │       ├── transport/
│   │       │   ├── stdio.ts        # Stdio 传输
│   │       │   └── sse.ts          # SSE 传输
│   │       └── types.ts
│   │
│   ├── permission-engine/          # 权限引擎
│   │   ├── package.json              # @rika-agent/permission-engine
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── pipeline.ts         # 7 步权限管道
│   │       ├── rules.ts            # 规则引擎
│   │       ├── classifier.ts       # Auto-mode 分类器
│   │       └── types.ts
│   │
│   ├── skill-system/               # Skill 插件系统
│   │   ├── package.json              # @rika-agent/skill-system
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── loader.ts           # 动态加载
│   │       ├── sandbox.ts          # 沙箱隔离
│   │       └── types.ts
│   │
│   └── config/                     # 共享配置
│       ├── typescript-config/
│       │   ├── package.json          # @rika-agent/typescript-config
│       │   ├── base.json
│       │   ├── node.json
│       │   └── react.json
│       └── eslint-config/
│           ├── package.json          # @rika-agent/eslint-config
│           └── index.js
│
├── raw/                            # 不可变原始资料 (Karpathy Layer 1)
│   ├── references/
│   │   ├── claude-code-architecture.md
│   │   └── karpathy-llm-wiki.md
│   └── specs/
│       ├── mcp-specification.md
│       └── react-loop-design.md
│
└── .omo/
    ├── plans/                      # 工作计划
    │   └── phase-1-foundation.md
    └── notepad/                    # 持久化笔记
```

### 4.2 依赖图 (Turbo 构建顺序)

```
                    @rika-agent/typescript-config
                              │
                    @rika-agent/shared
                   ┌────┰────┰────┰────┐
                   │    ┃    ┃    ┃    │
           agent-engine  ┃    ┃    ┃    │
                   │     ┃    ┃    ┃    │
           tool-system   ┃    ┃    ┃    │
                   │     ┃    ┃    ┃    │
           permission-   ┃    ┃    ┃    │
           engine        ┃    ┃    ┃    │
                   │     ┃    ┃    ┃    │
           mcp-client    ┃    ┃    ┃    │
                   │     ┃    ┃    ┃    │
           skill-system  ┃    ┃    ┃    │
                   │     ┃    ┃    ┃    │
                   └────┰────┰────┰────┘
                        │
                   apps/backend
                   ┌────┰────┐
                   │    ┃    │
              apps/cli  apps/docs
```

---

## 5. 核心组件设计

### 5.1 Agent 引擎 (@rika-agent/agent-engine)

**核心循环 — AsyncGenerator 模式** (参考 Claude Code `query.ts`):

```typescript
// 核心循环签名
async function* agentLoop(
  params: AgentParams
): AsyncGenerator<AgentEvent, AgentTerminal, void> {
  let state = createInitialState(params);

  while (true) {
    // Step 1: 设置决议
    const settings = resolveSettings(state);

    // Step 2: 上下文组装
    const context = assembleContext(state);

    // Step 3: 上下文压缩 (4层)
    const compressed = compressContext(context, state.tokenBudget);

    // Step 4: 模型调用 (流式)
    const response = yield* callModel(compressed);

    // Step 5: 停止条件检查
    if (response.stopReason === 'tool_use') {
      // Step 6: 工具分发
      const toolCalls = parseToolCalls(response);

      // Step 7: 权限检查
      const decisions = await checkPermissions(toolCalls, state);

      // Step 8: 工具执行
      const results = await executeTools(toolCalls, decisions);

      // Step 9: 注入结果，继续循环
      state = appendResults(state, results);
      yield { type: 'tool_results', results };
      continue;
    }

    // 无工具调用 → 完成
    yield { type: 'done', content: response.text };
    return { reason: 'completed' };
  }
}

type AgentTerminal =
  | { reason: 'completed'; content: string }
  | { reason: 'max_turns'; turns: number }
  | { reason: 'token_budget'; consumed: number }
  | { reason: 'user_abort' }
  | { reason: 'error'; error: Error };
```

**状态管理两层架构**:
- **Mutable Singleton** (`STATE`): ~80 字段，会话级基础设施（工作目录、配置、token 计数、telemetry）
- **Reactive Store** (~50行 Zustand): UI 驱动（消息列表、输入模式、工具审批、进度指示器）

**上下文压缩 4 层** (按顺序执行，最便宜的先):

| 层级 | 策略 | 触发条件 |
|------|------|----------|
| 1. Budget Reduction | 按比例截断历史 | token > budget |
| 2. Snip | 删除冗余系统消息 | 会话中期 |
| 3. Microcompact | 压缩中间 tool results | >5 轮工具调用 |
| 4. Context Collapse | LLM 总结历史后截断 | 前 3 层不足 |

### 5.2 工具系统 (@rika-agent/tool-system)

**Tool 接口** (统一抽象，30+ 方法，fail-closed 默认值):

```typescript
interface Tool<TInput = unknown, TOutput = unknown> {
  // 元数据
  name: string;
  description: string;
  parameters: z.ZodSchema<TInput>;

  // 权限标记 (fail-closed: 默认 false)
  isReadOnly(): boolean;            // 默认 false → 需要权限
  isConcurrencySafe(): boolean;     // 默认 false → 串行执行
  isDestructive(input: TInput): boolean;

  // 生命周期
  validateInput(input: unknown): ValidationResult;
  checkPermissions(input: TInput, ctx: PermissionContext): PermissionResult;
  execute(input: TInput, ctx: ToolContext): Promise<TOutput>;
  cleanup?(ctx: ToolContext): Promise<void>;

  // 结果大小控制
  maxResultSizeChars: number;       // 超限 → 磁盘持久化 + 预览
}
```

**Fail-Closed 默认值** (安全设计):

| 属性 | 默认值 | 安全含义 |
|------|--------|----------|
| `isReadOnly` | `false` | 忘记标记 = 需要权限 |
| `isConcurrencySafe` | `false` | 忘记标记 = 串行执行 |
| `isDestructive` | 基于 input 自动推断 | 无法推断 = 视为破坏性 |

**工具注册与过滤**:

```
getAllBaseTools()  // 42+ 内置工具，平铺数组
  │
  ├─ Feature Flags → 构建时删减
  ├─ Deny Rules    → 运行时过滤
  ├─ Permission    → 分层过滤
  └─ Mode Filters  → plan/auto/default
  │
  ▼
Tool Registry (partition-sort: built-in prefix + MCP suffix)
```

**内置工具清单 (初版)**:

| 类别 | 工具 | 说明 |
|------|------|------|
| **文件** | `read`, `write`, `edit`, `glob`, `grep` | 文件系统操作 |
| **命令** | `bash`, `exec` | Shell 执行 |
| **网络** | `web_fetch`, `web_search` | 网络访问 |
| **Agent** | `sub_agent`, `ask_user` | 递归代理 |
| **MCP** | `mcp_tool_call` | MCP 工具桥接 |
| **系统** | `think`, `error_report` | 内部工具 |

### 5.3 MCP 集成 (@rika-agent/mcp-client)

MCP 是关键的协议扩展层，让 Agent 可以接入**任意外部工具生态**。

**架构**:

```
Agent (host)
  │
  ├─ MCP Client Manager
  │     │
  │     ├─ Client A ── Stdio Transport ── Server A (本地进程)
  │     ├─ Client B ── SSE Transport ──── Server B (远程服务)
  │     └─ Client C ── Streamable HTTP ── Server C
  │
  ├─ Tool Registry (MCP tools 自动注册为 Tool 子类)
  │
  └─ Permission Gate (MCP 工具同样通过权限管道)
```

**连接生命周期**:
1. `initialize` — 能力协商 (capability negotiation)
2. `tools/list` — 获取工具列表 → 自动注册到 Tool Registry
3. `tools/call` — 执行工具调用 → 通过 Permission Gate
4. `resources/list`、`resources/read` — 资源读取
5. `prompts/list`、`prompts/get` — 提示模板
6. `shutdown` / `disconnect` — 优雅关闭

**MCP Primitives 支持**:

| Primitive | 服务端提供 | 客户端消费 |
|-----------|-----------|-----------|
| **Tools** | 可执行函数 | Agent 自动选择调用 |
| **Resources** | 结构化数据 | Agent 读取作为上下文 |
| **Prompts** | 模板消息 | Agent 使用预定义工作流 |
| **Sampling** | ← 请求 LLM 生成 | 服务端反向请求 |

### 5.4 权限引擎 (@rika-agent/permission-engine)

**7 步权限管道** (参考 Claude Code `hasPermissionsToUseToolInner`):

```
Step 1: Tool.checkPermissions()     → 工具自身意见 (allow/deny/passthrough)
Step 2a: Deny Rules                 → 第一优先级匹配则拒绝
Step 2b: Ask Rules                  → 第二优先级匹配则询问
Step 2c: Allow Rules                → 第三优先级匹配则放行
Step 3: Mode Transformation         → default/auto/acceptEdits/bypass/dontAsk
Step 4: Auto Classifier             → (仅 auto 模式) AI 判断
Step 5: Policy Limits               → 不可绕过规则 (rm -rf /)
```

**权限模式**:

| 模式 | 行为 | 用例 |
|------|------|------|
| `default` | 敏感操作确认 | 首次使用 |
| `acceptEdits` | 自动接受文件编辑 | 日常开发 |
| `plan` | 只读模式 | 代码审查 |
| `auto` | AI 分类器自动决策 | 专家用户 |
| `dontAsk` | 自动拒绝(白名单除外) | 脚本/CI |
| `bypassPermissions` | 跳过所有提示 | 受信环境 |

**规则来源优先级**:
1. 项目 `.rika-agent/permissions.json` (团队策略)
2. 用户 `~/.config/rika-agent/permissions.json`
3. 运行时 `/permissions` 命令配置
4. Policy Limits (不可绕过)

### 5.5 Skill 系统 (@rika-agent/skill-system)

Skill 是**能力包** — 一组预配置的工具 + 提示词 + 权限配置，可动态加载：

```typescript
interface Skill {
  name: string;
  version: string;
  description: string;

  // Skill 注册的工具
  tools: Tool[];

  // Skill 注入的系统提示
  systemPrompt?: string;

  // Skill 需要的权限
  requiredPermissions: PermissionRule[];

  // Skill 使用的 MCP 服务器
  mcpServers?: MCPConfig[];

  // 生命周期
  onLoad?(ctx: SkillContext): Promise<void>;
  onUnload?(ctx: SkillContext): Promise<void>;
}
```

**Skill 加载流程**:
1. 扫描 `~/.config/rika-agent/skills/` 或项目 `.rika-agent/skills/`
2. 按 `package.json` 加载每个 skill 的入口模块
3. 调用 `onLoad` → 注册工具 → 注入提示词 → 连接 MCP
4. Agent 循环中 skill 的工具无缝可用

### 5.6 TUI 前端 (apps/cli — Ink React)

**组件树**:

```
<App>
  ├── <ErrorBoundary>
  ├── <ChatPanel>           ← 消息流主区域
  │     ├── <MessageList>   ← 虚拟滚动消息列表
  │     │     ├── <UserMessage>
  │     │     ├── <AssistantMessage>  ← markdown 渲染
  │     │     └── <ToolCallMessage>   ← tool 调用状态
  │     └── <StreamingContent>        ← 流式内容
  │
  ├── <InputBar>            ← 输入区域 (Vim mode optional)
  │     ├── <TextInput>
  │     └── <ModeIndicator>
  │
  ├── <ToolCallView>        ← 侧边/底部面板
  │     ├── <ToolStatus>
  │     └── <PermissionPrompt>
  │
  ├── <StatusBar>           ← 底部状态栏
  │     ├── <TokenCounter>
  │     ├── <ModelIndicator>
  │     └── <SessionInfo>
  │
  └── <PermissionDialog>    ← 模态权限确认
```

**与后端通信**:

```
┌─────────┐   HTTP/SSE    ┌──────────┐
│  CLI     │◄────────────►│ Backend  │
│  (Ink)  │   stream      │ (Hono)   │
└─────────┘               └──────────┘
  用户输入 ──POST /api/agent/chat──►
  ◄── SSE stream ───────────── text_delta
  ◄── SSE stream ───────────── tool_use
  ◄── SSE stream ───────────── tool_result
```

### 5.7 Hono 后端 (apps/backend)

**API 路由设计**:

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/v1/agent/chat` | 发送消息 (返回 SSE stream) |
| POST | `/api/v1/agent/interrupt` | 中断当前生成 |
| GET  | `/api/v1/tools` | 列出可用工具 |
| POST | `/api/v1/tools/:name/execute` | 手动执行工具 |
| GET  | `/api/v1/mcp/servers` | 列出 MCP 服务器 |
| POST | `/api/v1/mcp/servers` | 注册 MCP 服务器 |
| GET  | `/api/v1/permissions/rules` | 获取权限规则 |
| POST | `/api/v1/permissions/rules` | 添加权限规则 |
| POST | `/api/v1/permissions/decide` | 权限决策 |
| GET  | `/api/v1/sessions` | 会话管理 |
| POST | `/api/v1/sessions` | 创建会话 |
| GET  | `/api/v1/health` | 健康检查 |

**后端架构模式**: 借鉴 Hono Clean Architecture 实践

```
routes/  → 薄层 HTTP 处理 (validate + call service + respond)
services/ → 业务逻辑 (纯函数，无 HTTP 细节)
tools/   → 工具实现 (可跨 services、CLI、cron 复用)
middleware/ → 横切关注点 (auth, error, logging, CORS)
```

### 5.8 VitePress 文档站 (Karpathy Wiki Layer 2)

**文档站定位**: LLM 自主维护的知识库。

**目录结构**:
```
apps/docs/
├── index.md                     # 首页
├── guide/
│   ├── getting-started.md       # 快速开始
│   ├── architecture.md          # 架构概览
│   ├── agent-loop.md            # Agent 循环详解
│   ├── tool-system.md           # 工具系统
│   ├── permissions.md           # 权限管理
│   ├── mcp-integration.md       # MCP 集成
│   └── skill-development.md     # Skill 开发指南
├── api/                         # API 参考
│   ├── agent-engine.md
│   ├── tool-system.md
│   ├── mcp-client.md
│   └── permission-engine.md
├── references/                  # 参考资料
│   ├── react-loop-spec.md
│   ├── mcp-spec.md
│   └── claude-code-compare.md
└── changelog/                   # 变更日志 (LLM 维护)
    └── index.md
```

**LLM 维护文档的工作流** (参考 Karpathy 的 ingest→query→lint 循环):
1. **Ingest**: 代码变更后，LLM 读取 diff，更新相关文档页
2. **Query**: 用户问题 → LLM 搜索文档站 → 合成答案并可选地归档为新页
3. **Lint**: 定期健康检查 — 矛盾检查、过期声明、孤立页面、缺失引用

---

## 6. 开发路线图

### 总体阶段

```
Phase 1 (2周)  Phase 2 (3周)  Phase 3 (2周)  Phase 4 (持续)
────────────── ────────────── ────────────── ─────────────────
Monorepo 骨架    Tool 系统       MCP + Skill     Web UI
Config 初始化    内置工具实现     协议集成         Web 前端开发
Agent Engine    Permission       VitePress      CI/CD 流水线
Hono 后端       引擎           文档站初始化      远程缓存
Ink TUI 雏形    Agent 联调      Multi-agent     包发布
                              Hooks 系统
```

### 阶段详情

#### Phase 1: 基础设施与核心骨架 (预估 2 周)

| 任务 | 交付物 |
|------|--------|
| pnpm + Turbo monorepo 初始化 | 构建通过，`pnpm build` 成功 |
| TypeScript 共享配置 | `@rika-agent/typescript-config` |
| `@rika-agent/shared` 类型定义 | 核心类型：Agent, Tool, Message, Permission |
| `@rika-agent/agent-engine` 骨架 | ReAct 循环 AsyncGenerator，空工具集 |
| Hono 后端应用骨架 | `/health` 端点，中间件，路由框架 |
| Ink CLI 骨架 | 渲染 `<App>`，连接后端，基础布局 |

#### Phase 2: 工具系统与权限引擎 (预估 3 周)

| 任务 | 交付物 |
|------|--------|
| `@rika-agent/tool-system` | Tool 接口，Registry，5+ 内置工具 |
| `@rika-agent/permission-engine` | 7 步管道，规则引擎，5 种权限模式 |
| 文件工具套件 | Read/Write/Edit/Glob/Grep |
| Bash 工具 | Shell 执行，超时控制，输出流式 |
| 网络工具 | web_fetch，web_search |
| Agent → 后端 → CLI 完整联调 | 端到端 chat 流程 |
| 权限 UI (Ink PermissionDialog) | 用户交互式权限确认 |

#### Phase 3: MCP + Skill + 文档站 (预估 2 周)

| 任务 | 交付物 |
|------|--------|
| `@rika-agent/mcp-client` | JSON-RPC 2.0，Stdio/SSE 传输 |
| MCP 自动注册 | MCP 工具 → Tool Registry |
| `@rika-agent/skill-system` | Skill 加载器，沙箱 |
| VitePress 文档站 | 架构、API、指南文档 |
| Sub-agent (Task) 系统 | 递归 Agent 循环 |
| Hooks 系统 | PreToolUse, PostToolUse 钩子 |

#### Phase 4: Web UI & 持续优化 (持续)

| 任务 | 交付物 |
|------|--------|
| Web UI (React/Vue) | Web 版 Agent 界面 |
| WebSocket 实时通信 | 实时流式体验 |
| CI/CD 流水线 | GitHub Actions, Turbo 远程缓存 |
| 性能优化 | 启动时间 < 100ms, 冷启动优化 |
| 社区生态 | 包发布，文档完善 |

---

## 7. 分阶段实施计划

### Phase 1 详细实施步骤

```
Week 1-2:
├── Day 1-2: Monorepo 初始化
│   ├── pnpm-workspace.yaml
│   ├── turbo.json (tasks 配置)
│   ├── 根 package.json + .npmrc + .gitignore
│   ├── tsconfig 共享配置 (base/node/react)
│   ├── eslint 共享配置
│   └── vite.config.ts 模板 (library mode + vite-plugin-dts)
│
├── Day 3-4: 共享包开发
│   ├── @rika-agent/shared — 类型定义
│   │   ├── types/agent.ts (AgentState, AgentEvent, AgentTerminal)
│   │   ├── types/tool.ts (Tool interface, ToolResult)
│   │   ├── types/message.ts (Message, Conversation)
│   │   └── types/permission.ts (PermissionRule, PermissionDecision)
│   └── @rika-agent/agent-engine — 核心循环
│       ├── react-loop.ts (AsyncGenerator 骨架)
│       ├── context.ts (Context assembly + compression)
│       └── types.ts
│
├── Day 5-6: Hono 后端
│   ├── apps/backend 初始化
│   ├── routes/agent.ts — SSE chat endpoint
│   ├── middleware/error.ts — 全局错误处理
│   └── services/agent-service.ts — Agent 编排
│
├── Day 7-8: Ink CLI 前端
│   ├── apps/cli 初始化 (Ink + TypeScript)
│   ├── components/App.tsx — 主布局
│   ├── components/ChatPanel.tsx — 消息流
│   ├── components/InputBar.tsx — 输入
│   ├── components/StatusBar.tsx — 状态
│   └── hooks/useAgent.ts — 后端连接
│
└── Day 9-10: 联调与验证
    ├── CLI → Backend → Agent 端到端流程
    ├── pnpm build 全量通过
    └── lsp_diagnostics 零错误
```

---

## 8. 参考与致敬

### 核心参考

| 参考 | 说明 |
|------|------|
| [Claude Code (Anthropic)](https://code.claude.com) | 核心设计灵感，Agent 循环、工具系统、权限管道 |
| [claude-code-from-source](https://github.com/alejandrobalderas/claude-code-from-source) | Claude Code 架构深度解析 |
| [claude-code-architecture](https://github.com/lai3d/claude-code-architecture) | Claude Code 逆向工程文档 |
| [Karpathy LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) | LLM 维护知识库模式 |
| [Model Context Protocol](https://modelcontextprotocol.io) | MCP 协议规范 |
| [Hono Framework](https://hono.dev) | 后端框架 |
| [Ink (React for CLI)](https://github.com/vadimdemedes/ink) | TUI 框架 |
| [Turborepo](https://turbo.build) | Monorepo 构建工具 |

### 致敬

本项目方法受 Claude Code 架构的直接影响，特别是：

- **AsyncGenerator Agent Loop** — `query.ts` 的单循环设计
- **Fail-Closed 工具安全** — 默认拒绝的安全哲学
- **分层权限管道** — 规则优先级与不可绕过策略
- **Partition-Sort 工具注册** — 提示缓存稳定性优化
- **两层状态管理** — 基础设施状态与 UI 状态分离

---

*本提案由 Sisyphus 调研编写，2026-06-20。待审批后开始 Phase 1 实施。*
