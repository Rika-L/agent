---
layout: home

hero:
  name: "rika-agent"
  text: "开源 AI 编程助手"
  tagline: "CLI TUI · Web UI · Hono 4.x 后端 · ReAct 循环 · MCP 协议 · pnpm monorepo · TypeScript"
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/getting-started
    - theme: alt
      text: 架构概览
      link: /guide/architecture

features:
  - title: TUI + Web 双前端
    details: Ink React 终端界面和 React + Vite + Tailwind Web UI，共享同一后端，支持流式输出、Markdown 渲染、主题切换。
  - title: ReAct Agent 循环
    details: AsyncGenerator 驱动的 while 循环，4 层上下文压缩，可辨识联合类型终端状态，自动错误重试（最多 2 次）。
  - title: 8 个内置工具
    details: bash/read/write/glob/grep/web_fetch/think/subagent，统一 Tool 接口，fail-closed 默认安全，Zod schema 验证。
  - title: 多模型提供商
    details: OpenAI / Anthropic / DeepSeek 统一 Provider 抽象，5 级推理深度映射，运行时动态切换。
  - title: 多会话管理
    details: 创建/切换/重命名/删除会话，磁盘持久化，Token 和 Cost 按会话独立追踪，重启恢复。
  - title: 配置方案
    details: /profile save/load/list/delete 管理多套配置（提供商、模型、API Key、推理深度），快速切换。 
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
