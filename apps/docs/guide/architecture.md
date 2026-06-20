# 架构概览

## 三层架构设计

灵感来源于 [Karpathy 的 LLM Wiki 模式](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)：

```
┌──────────────────────────────────────────┐
│  第3层: SCHEMA (AGENTS.md)               │
│  LLM 指令文件 — 项目上下文与约定            │
├──────────────────────────────────────────┤
│  第2层: WIKI (apps/docs/)                │
│  LLM 维护的知识库 — 架构、API、指南          │
├──────────────────────────────────────────┤
│  第1层: RAW (raw/ + 代码)                │
│  不可变的事实来源                           │
└──────────────────────────────────────────┘
```

## 系统架构

```
┌──────────┐   HTTP/SSE    ┌──────────────┐
│ CLI TUI  │◄────────────►│  后端服务      │
│ (Ink)    │   流式通信     │ (Hono)       │
└──────────┘               └──────┬───────┘
                                  │
                     ┌────────────┼────────────┐
                     ▼            ▼            ▼
              Agent 引擎    工具系统      MCP 客户端
             (ReAct 循环)  (注册表)     (JSON-RPC)
                                  │
                     ┌────────────┼────────────┐
                     ▼            ▼            ▼
                权限引擎      Skill 系统    Hooks 系统
                (7步管道)    (动态加载)    (拦截器)
```

## Agent 循环

核心 agent 循环是一个 `AsyncGenerator`，产生类型化的事件：

```
组装上下文 → 调用模型 → 解析工具 → 检查权限 → 执行工具 → 重复
```

详见 [Agent 循环](./agent-loop.md)。

## 关键设计决策

| 决策 | 选择 | 理由 |
|------|------|------|
| 循环模式 | AsyncGenerator | 自然背压、干净取消、类型化终端状态 |
| 工具安全 | Fail-Closed | 默认拒绝——更安全的行为 |
| 权限模型 | 7 步管道 | 规则优先级 + 不可绕过策略 |
| 状态管理 | 两层架构 | 可变单例 + 响应式存储 |
| 构建工具 | Vite 8 | library mode + dts 自动生成 |

## Monorepo 结构

```
agent/
├── apps/
│   ├── cli/        # Ink TUI 前端
│   ├── backend/    # Hono API 服务器
│   └── docs/       # VitePress 文档站
├── packages/
│   ├── shared/           # 共享类型与工具
│   ├── agent-engine/     # ReAct 循环核心
│   ├── tool-system/      # 工具抽象层
│   ├── mcp-client/       # MCP 协议客户端
│   ├── permission-engine/# 权限系统
│   ├── skill-system/     # Skill 插件系统
│   └── config/           # 共享配置
├── AGENTS.md       # LLM Schema 层
└── TECHNICAL_PROPOSAL.md
```
