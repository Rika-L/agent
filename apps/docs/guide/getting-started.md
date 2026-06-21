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

分别启动所需服务：

```bash
# 终端 1 — 后端 API 服务（必需）
pnpm dev:backend

# 终端 2 — CLI TUI 客户端
pnpm dev:cli

# 或终端 2 — Web UI（浏览器访问 http://localhost:5173）
pnpm dev:web

# 终端 3 — 文档站（可选）
pnpm dev:docs
```

CLI 和 Web UI 都通过 HTTP/SSE 与后端通信。启动后端后，CLI 自动连接 `http://localhost:3000`，Web UI 通过 Vite proxy 代理到后端。

### Web UI

Web UI 基于 React + Vite + Tailwind CSS，提供与 CLI TUI 相同的功能：

- 流式消息渲染（Markdown 加粗/代码/列表）
- 工具调用可视化（tool_use / tool_result 实时展示）
- 设置面板 — 切换提供商、模型、API Key、推理深度
- 亮色/暗色主题切换（持久化到 localStorage）
- 自动保存最近 50 条消息
- 自动滚动至最新消息
- 模型列表动态获取（`/api/v1/models`）

```bash
# 启动 Web UI（需要先启动后端）
pnpm dev:web
```

Web UI 的 Vite 配置代理 `/api` 请求到后端 `http://localhost:3000`，无需额外配置。

## 项目结构概览

```
agent/
├── apps/                    # 可部署应用
│   ├── cli/                 # Ink React TUI 客户端
│   ├── web/                 # React + Vite + Tailwind Web UI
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

## 会话管理

rika-agent 支持多会话管理，每个会话有独立的对话历史、token 用量和预览文本。

### 会话命令

| 命令 | 说明 |
|------|------|
| `/sessions` | 列出所有会话，显示 ID、标题、消息数 |
| `/session` | 查看当前会话信息（消息数、Token、提供商、模型） |
| `/session new` | 创建新会话并自动切换 |
| `/session <id>` | 切换到指定 ID 的会话 |
| `/rename <名称>` | 重命名当前会话 |
| `/clear` | 清空当前对话 |

### 自动持久化

- 会话列表存储在 `~/.config/rika-agent/sessions.json`
- 每个会话的消息存储在 `~/.config/rika-agent/sessions/<id>.json`
- 切换会话时自动保存当前会话，加载目标会话
- 重新启动时恢复最后的会话和消息

### 会话信息展示

`/context` 命令显示当前会话的详细上下文：

```
会话: 对话 1 (session_1712345678)
消息数: 12
Token: 1543 in / 2890 out
提供商: deepseek
模型: deepseek-v4-flash
```

## 配置方案（Profiles）

配置文件允许你保存和加载多套 Agent 设置（提供商、模型、API Key、推理深度），快速切换不同场景。

### 命令

| 命令 | 说明 |
|------|------|
| `/profile save <名称>` | 保存当前配置为方案 |
| `/profile load <名称>` | 加载已保存的方案 |
| `/profile list` | 列出所有方案 |
| `/profile delete <名称>` | 删除方案 |

### 示例

```bash
# 切换到 DeepSeek 模型并保存方案
/provider deepseek
/model deepseek-v4-flash
/profile save deepseek-work

# 切换到 Claude 方案
/profile load claude-code

# 查看所有方案
/profile list
```

### 存储位置

配置方案存储在 `~/.config/rika-agent/profiles/<名称>.json`，每个文件包含完整的 AgentSettings：

```json
{
  "provider": "deepseek",
  "model": "deepseek-v4-flash",
  "apiKey": "sk-...",
  "reasoningDepth": 2
}
```

## Token 与 Cost 追踪

CLI 的 StatusBar 实时显示当前会话的 Token 用量和 API 成本：

- **左侧**: 提供商标识（`DS` / `CL` / `OAI`）
- **右侧**: Token 用量（`1.5k→2.9k`）和估算成本（`<$0.001`）
- **会话信息**: `/context` 或 `/session` 查看详细数据

成本估算基于各模型官方定价（每 1K token 的 USD 价格）。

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
