# rika-agent

开源 AI 编程助手，类似 Claude Code。前后端分离架构，支持多模型提供商、终端 UI 和 Web UI。

## 特性

- 🤖 **多模型提供商** — OpenAI / Anthropic / DeepSeek，TUI 或 Web 切换
- 🛠 **工具系统** — bash / read / write / glob / grep / web_fetch / think / subagent
- 📋 **多会话管理** — 创建/切换/重命名，磁盘持久化
- ⚡ **Token + Cost 追踪** — 实时显示用量和 API 成本
- 🎮 **指令系统** — `/` 命令 + Tab 补全 (16+ 命令)
- 🔄 **错误重试** — LLM 调用失败自动重试
- 📊 **上下文可视化** — ContextBar 显示使用率
- 🌐 **Web UI** — React + Vite + Tailwind
- 🐙 **Git 集成** — /status /diff /log
- 📝 **Diff 查看** — 着色 DiffViewer
- 📦 **配置方案** — /profile save/load 管理多套配置

## 架构

```
┌──────────┐   HTTP/SSE    ┌──────────┐
│ CLI TUI  │◄────────────►│ Backend  │
│ (Ink)    │               │ (Hono)   │
└──────────┘               └────┬─────┘
                                │
┌──────────┐   HTTP/SSE         │
│ Web UI   │◄───────────────────┤
│ (React)  │   proxy /api       │
└──────────┘                    │
                     ┌──────────┴──────────┐
                     │  Agent Engine        │
                     │  ReAct Loop          │
                     │  Providers           │
                     │  Tool System         │
                     │  Permission Engine   │
                     └─────────────────────┘
```

## 快速开始

```bash
# 安装依赖
pnpm install

# 配置 API 密钥
cp .env.example .env
# 编辑 .env 填入密钥

# 终端 1: 启动后端
pnpm dev:backend

# 终端 2: 启动 CLI TUI
pnpm dev:tui

# 或终端 2: 启动 Web UI (http://localhost:5173)
pnpm dev:web
```

## 命令列表

| 命令 | 说明 |
|------|------|
| `/help` | 显示所有命令 |
| `/settings` | 打开设置面板 |
| `/model` | 查看/切换模型 |
| `/provider` | 查看/切换提供商 |
| `/key` | 设置 API 密钥 |
| `/reasoning` | 设置推理深度 0-4 |
| `/sessions` | 列出会话 |
| `/session new` | 新建会话 |
| `/session <id>` | 切换会话 |
| `/rename` | 重命名会话 |
| `/context` | 查看上下文信息 |
| `/clear` | 清空对话 |
| `/status` | Git 工作区状态 |
| `/diff` | Git 未暂存变更 |
| `/log` | Git 提交历史 |
| `/search` | 搜索消息 |
| `/profile` | 配置方案管理 |
| `/mcp` | MCP 服务器管理 |
| `/exit` | 退出 |

## 测试

```bash
pnpm test          # 全部测试
pnpm test:e2e      # 端到端集成测试
pnpm lint          # Biome 代码检查
pnpm format        # Biome 格式化
```

## 技术栈

- **语言**: TypeScript 5.9+
- **Monorepo**: pnpm + Turborepo v2
- **构建**: Vite 8
- **CLI TUI**: Ink (React for CLI)
- **Web UI**: React + Vite + Tailwind CSS
- **后端**: Hono 4.x
- **Agent**: AI SDK v6 (@ai-sdk/openai, @ai-sdk/anthropic)
- **文档**: VitePress
