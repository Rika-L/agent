# 变更日志

## [2026-06-21] Web UI + Session 管理 + 文档完善

### Web UI (React + Vite + Tailwind)
- 新建 `apps/web/` — React + Vite + Tailwind CSS 前端
- 流式消息渲染（Markdown 加粗/代码/列表）
- 工具调用实时可视化（tool_use / tool_result 事件展示）
- 设置面板 — 提供商/模型/API Key/推理深度切换
- 亮色/暗色主题切换（持久化 localStorage）
- 消息自动保存（最近 50 条到 localStorage）
- 自动滚动至最新消息
- 模型列表动态加载（`GET /api/v1/models`）
- Vite proxy 代理 `/api` 到后端 `http://localhost:3000`

### 会话管理增强
- `useSessions.ts` — 多会话 CRUD Hook（创建/切换/删除/重命名）
- 会话列表持久化到 `~/.config/rika-agent/sessions.json`
- 每条会话消息持久化到 `~/.config/rika-agent/sessions/<id>.json`
- 切换会话时自动保存当前会话、加载目标会话
- 会话预览文本（第一条消息截断 80 字符）
- Token 用量按会话独立追踪
- `/sessions` — 列出所有会话
- `/session` — 查看当前会话详情
- `/session new` — 新建会话
- `/rename` — 重命名会话

### 配置方案 (Profiles)
- `profile-store.ts` — 配置方案持久化到 `~/.config/rika-agent/profiles/`
- `/profile save <名称>` — 保存当前设置
- `/profile load <名称>` — 加载已保存方案
- `/profile list` — 列出所有方案
- `/profile delete <名称>` — 删除方案

### Think + SubAgent 工具
- `think` 工具 — Agent 调用 LLM 进行深度推理（复杂问题分解、多步骤推理）
- `subagent` 工具 — 子代理执行独立任务（代码审查、文件分析等）
- `getDefaultTools()` 现返回 8 个工具（bash/read/write/glob/grep/web_fetch/think/subagent）
- 完全测试覆盖（think.test.ts + subagent.test.ts）

### SSE 心跳与会话恢复
- 后端 15 秒间隔 SSE 心跳保活
- 会话恢复 — 重启后自动加载最后会话的消息
- 大输出自动保存到磁盘文件（`save-output.ts`）
- `/interrupt` 端点中断当前生成

### Cost + Token 追踪
- `cost-calc.ts` — 8 个模型的单价表（OpenAI / DeepSeek / Claude）
- `done` 事件携带累计 Token 用量
- 前端 StatusBar 实时显示 Token 和 Cost
- 按会话独立存储 Token 用量

### 后端请求验证
- Zod schema 验证 `POST /chat` 请求体
- 消息非空校验 + 长度限制 10000 字符
- 设置字段可选校验

### 质量与 CI
- Biome 代码质量检查（`pnpm lint` + `pnpm format`）
- GitHub Actions CI/CD — lint + typecheck + test
- 修复全局类型错误（PermissionMode 枚举、glob 返回类型）
- `@types/node` 统一升级消除版本冲突

### 文件变更
| 文件 | 变更 |
|------|------|
| `apps/web/` | 新建 — React + Vite + Tailwind Web UI |
| `apps/web/package.json` | 新建 — Web UI 依赖 |
| `apps/web/vite.config.ts` | 新建 — Vite proxy + React 配置 |
| `apps/web/src/App.tsx` | 新建 — 完整 Web 聊天应用 |
| `apps/web/src/main.tsx` | 新建 — React 入口 |
| `apps/web/src/index.css` | 新建 — Tailwind 样式 |
| `apps/cli/src/lib/session-messages.ts` | 新建 — 会话消息持久化 |
| `apps/cli/src/lib/session-store.ts` | 新建 — 会话列表持久化 |
| `apps/cli/src/lib/profile-store.ts` | 新建 — 配置方案存储 |
| `apps/cli/src/lib/cost-calc.ts` | 新建 — Token 成本估算 |
| `apps/cli/src/lib/save-output.ts` | 新建 — 大输出保存到文件 |
| `apps/cli/src/lib/model-aliases.ts` | 新建 — 模型别名映射 |
| `apps/cli/src/hooks/useSessions.ts` | 新建 — 多会话管理 Hook |
| `apps/cli/src/hooks/useAgent.ts` | 重写 — session + cost + settings 集成 |
| `apps/cli/src/commands.ts` | 扩展 — /sessions /session /rename /profile /search /context |
| `apps/cli/src/components/ContextBar.tsx` | 新建 — 上下文使用率可视化 |
| `apps/cli/src/components/DiffViewer.tsx` | 新建 — Git diff 着色渲染 |
| `apps/cli/src/components/MarkdownRenderer.tsx` | 新建 — 粗体/代码块/列表渲染 |
| `apps/cli/src/components/App.tsx` | 扩展 — session/profile/context 集成 |
| `apps/cli/src/components/StatusBar.tsx` | 扩展 — Token + Cost + 提供商标识 |
| `apps/cli/src/components/ChatPanel.tsx` | 扩展 — 工具结果截断、滚动增强 |
| `apps/backend/src/routes/agent.ts` | Zod 验证 + SSE 心跳 + interrupt |
| `apps/backend/src/routes/models.ts` | 新建 — 模型列表 API |
| `packages/tool-system/src/built-in/think.ts` | 新建 — 深度推理工具 |
| `packages/tool-system/src/built-in/subagent.ts` | 新建 — 子代理工具 |
| `packages/tool-system/src/built-in/index.ts` | 扩展 — 导出 8 个工具 |
| `turbo.json` | CI 任务配置 |
| `.github/workflows/ci.yml` | 新建 — CI 流水线 |
| `biome.json` | Biome 代码质量配置 |
| 全局 `@types/node` | 统一升级消除冲突 |
| `apps/docs/api/agent-engine.md` | Provider 接口 + Token 追踪 + 错误恢复 |
| `apps/docs/api/tool-system.md` | 8 工具概览 + think/subagent 详细文档 |
| `apps/docs/guide/getting-started.md` | Web UI + 会话管理 + 配置方案 + Cost 追踪 |

## [2026-06-21] 指令系统 + 推理深度扩展

### 指令系统 (/) 
- 新增 `commands.ts` — 8 个命令: `/help /settings /model /provider /key /reasoning /clear /exit`
- App.tsx 提交时自动检测 `/` 前缀，拦截并执行命令而非发送到后端
- ESC 保留为设置面板快捷键，`/settings` 效果相同
- 15 个测试用例覆盖所有命令及边界情况

### 推理深度 5 级
- 从 3 级(关闭/标准/深度) 扩展为 5 级(关闭/低/中/高/深度思考)
- Provider 映射: 0→不传递, 1→low, 2→medium, 3→high, 4→xhigh
- 修复 bug: level 0 之前错误传递 `reasoningEffort: 'low'`
- 5 个测试用例验证各级映射

### 文件变更
| 文件 | 变更 |
|------|------|
| `apps/cli/src/commands.ts` | 新建 — 命令注册表与执行器 |
| `apps/cli/src/__tests__/commands.test.ts` | 新建 — 15 个命令测试 |
| `apps/cli/src/components/App.tsx` | 接入命令拦截 + 新 useAgent 属性 |
| `apps/cli/src/hooks/useAgent.ts` | 暴露 setError + clearMessages |
| `apps/cli/src/components/SettingsPanel.tsx` | 推理深度 5 级 + %5 循环 |
| `apps/cli/package.json` + vitest.config.ts | CLI 测试基础设施 |
| `packages/agent-engine/src/providers/openai.ts` | 0-4 映射 + bugfix |
| `packages/agent-engine/src/providers/__tests__/openai.test.ts` | 5 个推理深度测试 |

## [2026-06-20] 模型选择 + DeepSeek + 推理深度 + 设置面板

### 新功能
- **DeepSeek 提供商支持** — 复用 OpenAI 兼容 API，默认 endpoint `https://api.deepseek.com`
- **推理深度 (reasoningDepth)** — 映射到 OpenAI `reasoning_effort` (0=low/1=medium/2=high)，影响 o1/o3/DeepSeek-R1 的思考深度
- **CLI 设置面板** — `SettingsPanel.tsx`，全键盘操作 (↑↓/jk 选择，Enter 确认，ESC 返回)
  - AI 提供商选择 (OpenAI / Anthropic / DeepSeek)
  - 模型列表 (每个提供商动态绑定)
  - API Key 输入 (掩码显示)
  - 推理深度滑块 (关闭 / 标准 / 深度)
- **动态运行时配置** — `POST /chat` 接受 `settings` 覆盖 .env 配置
- **StatusBar 显示当前提供商** — 右侧 `ESC 设置` 提示

### 变更文件
| 文件 | 变更 |
|------|------|
| `packages/shared/src/types/agent.ts` | `reasoningDepth` + `'deepseek'` provider |
| `packages/shared/src/types/env.ts` | `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL` |
| `packages/agent-engine/src/providers/types.ts` | `reasoningDepth` in ProviderConfig |
| `packages/agent-engine/src/providers/openai.ts` | reasoningDepth → reasoningEffort 映射 |
| `packages/agent-engine/src/providers/index.ts` | `'deepseek'` case |
| `packages/agent-engine/src/react-loop.ts` | reasoningDepth 传递 |
| `apps/backend/src/config.ts` | DeepSeek 配置 + `createAgentConfig` 接受 overrides |
| `apps/backend/src/routes/agent.ts` | 接受 settings 请求体字段 |
| `apps/backend/src/services/agent-service.ts` | processMessage 接受 settings 覆盖 |
| `apps/cli/src/hooks/useAgent.ts` | settings 状态管理 + 请求体集成 |
| `apps/cli/src/components/SettingsPanel.tsx` | 新建 — 全键盘设置面板 |
| `apps/cli/src/components/App.tsx` | chat/settings 模式切换 |
| `apps/cli/src/components/StatusBar.tsx` | 显示当前提供商 |
| `.env.example` | DeepSeek 配置节 |

## [2026-06-20] Phase 1 — 可运行的多模型 Agent

### LLM Provider 层
- 新建 `packages/agent-engine/src/providers/` — 统一 Provider 抽象
- 实现 OpenAI Provider (`@ai-sdk/openai`) — 消息转换、工具调用解析、finishReason 映射 (31 tests)
- 实现 Anthropic Provider (`@ai-sdk/anthropic`) — 同上接口，20 tests
- Provider 工厂 `createProvider()` 支持按名称切换 provider

### 配置系统
- 新建 `apps/backend/src/config.ts` — `loadConfig()` 加载 .env + `createAgentConfig()` 构建 AgentConfig
- 新建 `.env.example` — OpenAI、Anthropic 密钥模板
- 后端启动时自动检测 API 密钥并给出友好提示

### 内置工具 (6个)
- `bash` — Shell 命令执行 (超时控制、危险命令检测)
- `read` — 文件读取 (文本/base64、偏移量控制)
- `write` — 文件写入 (自动创建父目录)
- `glob` — Glob 文件搜索
- `grep` — 文本内容搜索 (递归目录、正则匹配)
- `web_fetch` — URL 内容获取 (超时、User-Agent)
- 导出 `getDefaultTools()` 一键注册全部工具 (44 tests)

### Agent 循环重写
- `react-loop.ts` 从桩代码升级为真实实现
- 注入系统提示词 → 调用 LLM Provider → 追加 assistant 响应到消息历史
- 解析 finishReason: `stop`→完成, `tool_use`→执行工具, `error`→报错
- 工具执行后将结果追加回消息历史 (支持多轮工具调用)
- 支持 AbortSignal 中断、max_turns 限制

### 后端集成
- `agent-service.ts` 接入配置+工具+权限引擎
- 路由层传递 RuntimeConfig 到 service
- SSE 流式响应: delta → tool_use → tool_result → done

### CLI 集成
- `useAgent.ts` 重写 — SSE 流解析、DisplayMessage 追踪、流式状态管理
- `App.tsx` 连接 useAgent hook → UI 组件
- `ChatPanel.tsx` 实时渲染流式文本 + 工具调用状态
- `InputBar.tsx` 使用 ink `useInput` 替代无类型 ink-text-input
- `StatusBar.tsx` 显示连接状态和流式指示器

### 测试基础设施
- vitest workspace 配置 (7 个子项目)
- 各包 vitest.config.ts + `test` 脚本
- 共享 test-utils (createMockTool, createMockMessage, createToolCall)
- 总计 84 测试用例通过

## [2026-06-20] 完善文档指南

- 重写 `apps/docs/guide/tool-system.md` — 357 行，涵盖 fail-closed 哲学、Tool 接口（30+ 方法）、注册表模式、内置工具清单、过滤管道、结果大小控制
- 新建 `apps/docs/guide/permissions.md` — 375 行，涵盖 7 步管道、6 种权限模式、规则评估顺序、规则来源优先级、Policy Limits、Auto 模式三段式分类器
- 新建 `apps/docs/guide/mcp-integration.md` — 543 行，涵盖 JSON-RPC 2.0、连接生命周期、四种原语、三种传输层、mcp-client 包设计、MCP 工具自动注册
- 新建 `apps/docs/guide/skill-development.md` — 492 行，涵盖 Skill 接口定义、加载流程、完整 Postgres Skill 开发示例、MCP 封装最佳实践
- 所有文档使用中文编写，含完整 TypeScript 代码示例

## [2026-06-20] v0.1 — 项目初始化

### 技术方案
- 创建 `TECHNICAL_PROPOSAL.md` — 完整架构设计与实施路线图
- 调研 Claude Code 架构、MCP 协议、Hono 框架、Ink TUI
- 参考 Karpathy LLM Wiki 三层架构模式

### 项目骨架
- 初始化 pnpm monorepo (workspace + Turborepo v2)
- 创建 6 个核心 package：
  - `@rika-agent/shared` — 共享类型 (Agent, Tool, Message, Permission)
  - `@rika-agent/agent-engine` — AsyncGenerator ReAct 循环
  - `@rika-agent/tool-system` — Tool 接口与注册表 (fail-closed)
  - `@rika-agent/permission-engine` — 7 步权限管道
  - `@rika-agent/mcp-client` — MCP JSON-RPC 客户端
  - `@rika-agent/skill-system` — Skill 动态加载系统
- 创建 3 个应用：
  - `@rika-agent/cli` — Ink React TUI
  - `@rika-agent/backend` — Hono API + SSE 流式通信
  - `@rika-agent/docs` — VitePress 文档站

### 工具链配置
- Vite 8 library mode 构建配置 (vite.config.ts × 8)
- TypeScript 严格模式 (Bundler moduleResolution)
- Turborepo v2 任务管道 (tasks 配置)

### 文档站
- 初始化 VitePress 文档站 (apps/docs/)
- 编写架构指南、Agent 循环文档、工具系统、权限管理、MCP 集成、Skill 开发
- 编写 API 参考文档 (agent-engine, tool-system, mcp-client, permission-engine)
- 编写参考资料 (ReAct 设计规范、MCP 协议参考、Claude Code 对比)
- 更新 AGENTS.md — 完整 Schema 层 (文档树 + 维护工作流)
- 所有文档使用中文编写

### 注释中文化
- 28 个 TypeScript 源文件注释全部从英文转换为中文
- 覆盖 packages/ 和 apps/ 下所有源代码

### Git 规范
- AGENTS.md 新增 Conventional Commits 提交规范
- 定义 8 种 type 和 11 个 monorepo scope
- 描述语言使用中文，现在时态
