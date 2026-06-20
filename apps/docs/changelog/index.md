# 变更日志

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
