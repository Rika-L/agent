# rika-agent — AGENTS.md (Schema Layer)

> 本项目是一个开源的 AI 编程助手，类似 Claude Code，采用前后端分离架构。
> 本文档是 Karpathy 三层架构中的 **Schema Layer** — 告诉 LLM 项目结构、约定、维护规范。

## 项目本质

**三层架构** (参考 Karpathy LLM Wiki 模式):

| 层 | 内容 | LLM 职责 |
|----|------|----------|
| **Layer 1: Raw** | `raw/` + 代码 | 只读。这是不可变的事实来源 |
| **Layer 2: Wiki** | `apps/docs/` (VitePress) | **创建、更新、维护所有文档**。架构决策、API 文档、使用指南 |
| **Layer 3: Schema** | `AGENTS.md` | **本文档。** 共同演进，随项目成长更新 |

### 核心工作流

```
Ingest (新代码/新知识)
  → LLM 读取
  → 更新相关文档页
  → 更新索引 (apps/docs/index.md)
  → 追加变更日志 (apps/docs/changelog/)

Query (用户问题)
  → LLM 搜索文档站
  → 合成答案 + 引用来源
  → 有价值的答案 → 归档为新文档页

Lint (定期健康检查)
  → 检查矛盾、过期声明、孤立页面
  → 主动建议改进
```

## 项目架构速览

```
agent/
├── apps/           # 可部署应用
│   ├── cli/        # TUI 客户端 (Ink React)
│   ├── backend/    # Hono API 服务
│   └── docs/       # VitePress 文档站 (LLM 维护)
├── packages/       # 共享库 (全部 @rika-agent/*)
│   ├── shared/              # 类型和工具
│   ├── agent-engine/        # ReAct 循环核心
│   ├── tool-system/         # 工具抽象层
│   ├── mcp-client/          # MCP 协议客户端
│   ├── permission-engine/   # 权限引擎
│   ├── skill-system/        # Skill 插件系统
│   └── config/              # 共享配置 (tsconfig/eslint)
├── raw/            # 不可变原始资料 (Layer 1)
├── AGENTS.md       # 本文档 (Layer 3 - Schema)
└── TECHNICAL_PROPOSAL.md
```

## 文档站结构 (apps/docs/)

LLM 必须维护以下文档结构。文档站基于 VitePress，所有文档采用 Markdown 格式。

```
apps/docs/
├── index.md                     # 首页 (hero + features)
├── .vitepress/config.ts         # VitePress 配置
│
├── guide/                       # 指南
│   ├── getting-started.md       # 快速开始 (安装、启动、首次使用)
│   ├── architecture.md          # 架构概览 (三层架构、系统架构图、设计决策)
│   ├── agent-loop.md            # Agent 循环详解 (9 步循环、AsyncGenerator、压缩器)
│   ├── tool-system.md           # 工具系统 (接口、注册表、内置工具、fail-closed)
│   ├── permissions.md           # 权限管理 (7 步管道、模式、规则)
│   ├── mcp-integration.md       # MCP 集成 (协议、传输、生命周期)
│   └── skill-development.md     # Skill 开发指南 (接口、加载流程、示例)
│
├── api/                         # API 参考
│   ├── agent-engine.md          # Agent 引擎 API
│   ├── tool-system.md           # 工具系统 API
│   ├── mcp-client.md            # MCP 客户端 API
│   └── permission-engine.md     # 权限引擎 API
│
├── references/                  # 参考资料
│   ├── react-loop-spec.md       # ReAct 循环设计规范
│   ├── mcp-spec.md              # MCP 协议参考
│   └── claude-code-compare.md   # 与 Claude Code 的对比
│
└── changelog/                   # 变更日志 (LLM 维护)
    └── index.md                 # 按时间倒序排列的变更记录
```

## 技术约束

- **包管理**: pnpm (workspace protocol, catalog 集中版本)
- **Monorepo**: Turborepo v2 (`tasks` 键, 非 `pipeline`)
- **语言**: TypeScript 5.7+ (严格模式)
- **TUI**: Ink (React for CLI) — 模板: `npx create-ink-app --typescript`
- **后端**: Hono 4.x — 模板: `npm create hono@latest`
- **文档**: VitePress — `pnpm add -D vitepress@latest`
- **构建工具**: Vite 8 (library mode + `vite-plugin-dts`)
- **运行时**: Node.js 20+
- **AI SDK**: AI SDK 或直接调用 LLM API

## 编码规范

1. **TypeScript 严格模式**: `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`
2. **禁止**: `as any`, `@ts-ignore`, `@ts-expect-error`, 空的 catch 块
3. **工具安全**: 所有 Tool 实现必须显式声明 `isReadOnly` 和 `isConcurrencySafe`（fail-closed 默认值）
4. **文件大小**: 单文件不超过 250 行纯逻辑代码
5. **测试**: TDD — 先写测试 (RED), 再实现 (GREEN), 再验证表面 (SURFACE)
6. **导入路径**: 使用 package exports (workspace 协议), 非相对路径
7. **Git 提交规范**: 使用 Conventional Commits 格式，scope 标注受影响的 package/模块。
   - 格式: `<type>(<scope>): <简短描述>`
   - type: `feat`(新功能) | `fix`(修复) | `chore`(杂项) | `docs`(文档) | `refactor`(重构) | `test`(测试) | `style`(格式) | `perf`(性能)
   - scope: `agent-engine` | `tool-system` | `cli` | `backend` | `docs` | `shared` | `mcp-client` | `permission-engine` | `skill-system` | `config` | `monorepo`
   - 描述用中文，时态用现在时，首字母不大写，末尾不加句号
   - 示例: `feat(agent-engine): 添加上下文压缩 4 层策略` | `fix(cli): 修复 SSE 断线重连` | `docs(api): 更新 permission-engine API 文档`
   - Breaking change 在描述后加 `BREAKING CHANGE:` 说明

## 文档维护约定

### LLM 写文档的规则

1. **每次代码变更 → 检查并更新文档**: 新增 feature 必须在 `apps/docs/` 下对应目录添加或更新文档
2. **文档格式**: Markdown, 必要时使用 Vue 组件增强
3. **文档站首页** (`apps/docs/index.md`): 保持简洁的项目介绍 + 快速开始链接
4. **变更日志**: `apps/docs/changelog/` — 每次变更必须在顶部追加记录
5. **引用其他文档**: 使用相对路径 Markdown 链接 `[title](./guide/topic.md)`
6. **代码示例**: 必须可运行，使用 TypeScript
7. **所有注释和文档必须使用中文**

### LLM 维护工作流

#### Ingest (知识摄入)
当新代码/新知识加入项目时：
1. LLM 读取新代码/知识
2. 更新相关的文档页（如果有新 package，在架构页添加）
3. 更新索引（`apps/docs/index.md` 的 features 部分）
4. 在 `apps/docs/changelog/index.md` 追加变更记录

#### Query (用户问答)
当用户提问时：
1. LLM 搜索 `apps/docs/` 下相关页面
2. 合成答案并引用来源文档
3. 如果答案有长期价值 → 创建新文档页归档

#### Lint (健康检查)
定期执行：
1. 检查文档间的矛盾
2. 标记过期声明（代码已变但文档未更新）
3. 查找孤立页面（无入链）
4. 建议改进

### 协作工作流

- 用户分配任务 → LLM 实施 → 更新文档 → 记录变更
- 遇到模糊需求: 问用户澄清, 不要猜测
- 用户有更好的方案: 记录采用, 更新相关文档

## 关键设计决策 (记录在案)

| 决策 | 选择 | 理由 |
|------|------|------|
| TUI 框架 | Ink (React) | Claude Code 验证, 组件化 |
| 后端框架 | Hono | 轻量, TypeScript 原生, 多运行时 |
| Agent 循环 | AsyncGenerator | 自然背压, 清晰取消, 类型安全终端状态 |
| 工具安全 | Fail-Closed | 忘记声明属性 = 获得更安全的行为 |
| 权限模式 | 7 步管道 | 规则优先级 + 不可绕过策略 |
| 文档站 | VitePress | Markdown 原声, 适合 LLM 维护 |
| 构建工具 | Vite 8 | library mode, dts 自动生成, 快速 HMR |

---

*本文档由 LLM 维护，随项目演进持续更新。最后更新: 2026-06-20*
