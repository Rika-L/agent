---
title: 快速开始
---

# 快速开始

## 环境要求

- **Node.js** 20+
- **pnpm** 10+
- **npm**（用于安装 pnpm：`npm install -g pnpm`）

## 安装步骤

```bash
# 克隆仓库
git clone https://github.com/your-org/rika-agent.git
cd rika-agent

# 安装依赖
pnpm install

# 构建所有包
pnpm build
```

## 启动方式

分别启动三个服务：

```bash
# 终端 1 — 后端 API 服务
pnpm dev:backend

# 终端 2 — CLI TUI 客户端
pnpm dev:cli

# 终端 3 — 文档站（可选）
pnpm dev:docs
```

前端 CLI 通过 HTTP/SSE 与后端通信。启动后端后，CLI 自动连接 `http://localhost:3000`。

## 项目结构概览

```
agent/
├── apps/                    # 可部署应用
│   ├── cli/                 # Ink React TUI 客户端
│   ├── backend/             # Hono API 服务
│   └── docs/                # VitePress 文档站
├── packages/                # 共享库（@rika-agent/*）
│   ├── shared/              # 类型定义和工具函数
│   ├── agent-engine/        # ReAct 循环核心
│   ├── tool-system/         # 工具抽象层
│   ├── mcp-client/          # MCP 协议客户端
│   ├── permission-engine/   # 权限引擎
│   └── skill-system/        # Skill 插件系统
├── raw/                     # 不可变原始资料
├── AGENTS.md                # LLM Schema 层
└── TECHNICAL_PROPOSAL.md    # 技术方案
```

## 第一个对话

启动 CLI 后，你将看到交互式终端界面：

```
┌─────────────────────────────────────────────┐
│  rika-agent v0.1                    Ctrl+C  │
├─────────────────────────────────────────────┤
│                                             │
│  ┌─ User ────────────────────────────────┐  │
│  │ 你好，帮我创建一个 README.md 文件      │  │
│  └───────────────────────────────────────┘  │
│                                             │
│  ┌─ Agent ───────────────────────────────┐  │
│  │ 好的，我来帮你创建 README.md 文件。     │  │
│  │                                         │  │
│  │ 🛠 正在使用 write 工具...              │  │
│  │ ✓ 文件已创建: README.md               │  │
│  └───────────────────────────────────────┘  │
│                                             │
│  > _                                        │
└─────────────────────────────────────────────┘
```

输入你的消息后按 Enter 发送，Agent 会回复并执行相应工具。支持 Vim 模式编辑和多行输入。

## 下一步

- [架构概览](./architecture) — 了解系统设计
- [Agent 循环](./agent-loop) — 了解 ReAct 循环原理
- [工具系统](./tool-system) — 了解内置工具和自定义工具
