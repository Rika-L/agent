---
layout: home

hero:
  name: "rika-agent"
  text: "开源 AI 编程助手"
  tagline: "Ink React TUI · Hono 4.x 后端 · ReAct 循环 · MCP 协议 · pnpm monorepo · TypeScript"
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/getting-started
    - theme: alt
      text: 架构概览
      link: /guide/architecture

features:
  - title: TUI 前端
    details: 基于 Ink React 的终端界面，支持 Flexbox 布局、Vim 模式、流式输出显示和命令历史。
  - title: ReAct Agent 循环
    details: AsyncGenerator 驱动的 while 循环，4 层上下文压缩，可辨识联合类型终端状态，yield* 可组合。
  - title: 工具系统
    details: 统一 Tool 接口，fail-closed 默认安全，42+ 内置工具，MCP 协议扩展，partition-sort 调度。
  - title: 权限引擎
    details: 7 步管道裁决流程（deny→ask→allow），6 种权限模式，AutoClassifier 自动分类，不可绕过策略。
  - title: MCP 协议
    details: 完整 MCP 客户端实现，JSON-RPC 2.0 消息层，Stdio/SSE 双传输，能力协商，流式工具调用。
  - title: Skill 插件
    details: 动态加载的能力包，聚合工具、提示词、MCP 服务器，社区可分发可安装。轻量级插件系统。
---

## 欢迎

rika-agent 是一个用 TypeScript 构建的开源 AI 编程助手。项目采用 **Karpathy 三层架构** 设计：

| 层 | 内容 | 维护者 |
|----|------|--------|
| **Schema** | `AGENTS.md` — 告诉 LLM 项目结构 | 与项目共同演进 |
| **Wiki** | 本文档站 — LLM 维护的知识库 | LLM 自动维护 |
| **Raw** | `raw/` + 源代码 — 不可变事实来源 | 只读 |

### 核心理念

- **前后端分离**：TUI 客户端通过 HTTP/SSE 与后端通信，允许多种前端实现
- **默认安全**：所有工具默认 fail-closed，权限引擎不可绕过
- **标准协议**：支持 MCP（Model Context Protocol），接入开放的工具体系
- **完全开源**：社区可自由审计、贡献、定制和分发

详细设计请参阅 [架构文档](./guide/architecture) 和 [技术方案](https://github.com/your-org/rika-agent/blob/main/TECHNICAL_PROPOSAL.md)。
