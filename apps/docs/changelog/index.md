# 变更日志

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
