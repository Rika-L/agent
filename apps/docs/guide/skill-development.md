---
title: Skill 开发
---

# Skill 开发指南

## 什么是 Skill

Skill 是一个可动态加载的能力包，将以下元素打包为一个可复用单元：

```
Skill = Tools + System Prompt + Permissions + MCP Servers
```

每个 skill 可以：

- 注册一个或多个工具到全局注册表
- 注入系统提示词，修改 agent 行为
- 声明所需的权限规则
- 定义启动时加载的 MCP 服务器配置
- 在 `onLoad`/`onUnload` 生命周期中执行初始化/清理

Skill 使用场景：

| Skill 类型 | 提供能力 | 示例 |
|-----------|----------|------|
| 语言工具 | 编译、运行、测试 | `python-skill`, `rust-skill` |
| 云服务 | 部署、配置 | `aws-skill`, `gcp-skill` |
| 代码审查 | PR 分析、质量报告 | `review-skill` |
| 数据库 | 查询、迁移 | `postgres-skill` |
| 自定义工作流 | 业务特定 | `deploy-skill` |

## Skill 接口定义

`packages/skill-system/src/types.ts`：

```typescript
import type { Tool } from '@rika-agent/shared';

export interface Skill {
  /** Skill 唯一名称 */
  name: string;

  /** 语义版本号 */
  version: string;

  /** 描述 */
  description: string;

  /** 注册的工具列表 */
  tools: Tool[];

  /** 额外系统提示词 */
  systemPrompt?: string;

  /** 所需的权限 */
  requiredPermissions?: string[];

  /** MCP 服务器配置 */
  mcpServers?: McpServerConfig[];

  /** 加载完成后的回调 */
  onLoad?(ctx: SkillContext): Promise<void>;

  /** 卸载前的清理回调 */
  onUnload?(ctx: SkillContext): Promise<void>;
}

export interface SkillContext {
  /** Skill 所在目录 */
  skillDir: string;

  /** 注册工具 */
  registerTool: (tool: Tool) => void;

  /** 注销工具 */
  unregisterTool: (name: string) => void;
}
```

### 属性详解

| 属性 | 必需 | 说明 |
|------|------|------|
| `name` | ✅ | 唯一标识，用于 skill 管理命令 |
| `version` | ✅ | 遵循 semver |
| `description` | ✅ | 面向 LLM 的描述，帮助 agent 决定何时使用 |
| `tools` | ✅ | 至少提供一个工具的空数组 |
| `systemPrompt` | ❌ | 附加提示词，追加到系统提示词末尾 |
| `requiredPermissions` | ❌ | 声明使用的权限规则 ID |
| `mcpServers` | ❌ | MCP 服务器配置，启动时自动连接 |
| `onLoad` | ❌ | 异步初始化，如数据库连接 |
| `onUnload` | ❌ | 异步清理，如关闭连接 |

## 加载流程

```
1. 扫描 (Scan)
    ↓ 遍历 skill 目录，找到入口文件
2. 加载 (Load)
    ↓ 动态导入 (import()) 入口文件
3. 验证 (Validate)
    ↓ 检查接口完整性
4. onLoad
    ↓ 执行初始化回调
5. 注册 (Register)
    ↓ 工具注入全局注册表
```

### 步骤详解

### 步骤 1：扫描

```typescript
async function scanSkills(skillDir: string): Promise<string[]> {
  const entries = await fs.readdir(skillDir, { withFileTypes: true });
  const skills: string[] = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const indexPath = path.join(skillDir, entry.name, 'index.ts');
      if (await fs.exists(indexPath)) {
        skills.push(indexPath);
      }
    }
  }

  return skills;
}
```

### 步骤 2：加载

```typescript
async function loadSkill(path: string): Promise<Skill> {
  // 动态导入（运行时加载）
  const module = await import(path);

  // 获取默认导出
  const skill: Skill = module.default ?? module.skill;
  if (!skill) {
    throw new Error(`Skill 入口需要 default 导出: ${path}`);
  }

  return skill;
}
```

### 步骤 3：验证

```typescript
function validateSkill(skill: Skill): void {
  const errors: string[] = [];

  if (!skill.name || typeof skill.name !== 'string') {
    errors.push('name 是必填字符串');
  }
  if (!skill.version || typeof skill.version !== 'string') {
    errors.push('version 是必填字符串');
  }
  if (!Array.isArray(skill.tools)) {
    errors.push('tools 必须是数组');
  }
  if (skill.systemPrompt && typeof skill.systemPrompt !== 'string') {
    errors.push('systemPrompt 必须是字符串');
  }
  if (skill.onLoad && typeof skill.onLoad !== 'function') {
    errors.push('onLoad 必须是函数');
  }
  if (skill.onUnload && typeof skill.onUnload !== 'function') {
    errors.push('onUnload 必须是函数');
  }

  if (errors.length > 0) {
    throw new Error(`Skill '${skill.name}' 验证失败:\n${errors.join('\n')}`);
  }
}
```

### 步骤 4：onLoad

```typescript
async function initializeSkill(skill: Skill, ctx: SkillContext): Promise<void> {
  // 注册所有工具
  for (const tool of skill.tools) {
    ctx.registerTool(tool);
  }

  // 连接 MCP 服务器
  if (skill.mcpServers) {
    for (const config of skill.mcpServers) {
      const session = createMcpSession(config);
      await session.connect();
      // 将 MCP 工具注册为 skill 工具
      const mcpTools = await session.listTools();
      for (const def of mcpTools) {
        ctx.registerTool({
          name: `${skill.name}_${def.name}`,
          description: def.description,
          parameters: jsonSchemaToZod(def.inputSchema),
          isReadOnly: true,
          isConcurrencySafe: false,
          async execute(input) {
            return session.callTool(def.name, input);
          },
        });
      }
    }
  }

  // 调用 skill 自定义初始化
  await skill.onLoad?.(ctx);
}
```

### 加载器实现

```typescript
export interface SkillLoader {
  loadSkill(path: string): Promise<Skill>;
  unloadSkill(name: string): Promise<void>;
  getLoadedSkills(): Skill[];
}

export function createSkillLoader(): SkillLoader {
  const loaded = new Map<string, Skill>();

  return {
    async loadSkill(path: string): Promise<Skill> {
      const skill: Skill = {
        name: 'stub-skill',
        version: '0.0.1',
        description: `Stub skill from ${path}`,
        tools: [],
      };
      loaded.set(skill.name, skill);
      return skill;
    },

    async unloadSkill(name: string) {
      loaded.delete(name);
    },

    getLoadedSkills(): Skill[] {
      return Array.from(loaded.values());
    },
  };
}
```

## 开发一个自定义 Skill：完整指南

下面以开发一个 `postgres-skill` 为例，从零创建自定义 skill。

### 1. 项目结构

```
skills/postgres-skill/
├── index.ts          # 入口：导出 Skill 对象
├── tools/
│   ├── query.ts      # 查询工具
│   └── migrate.ts    # 迁移工具
├── prompts/
│   └── system.md     # 系统提示词
├── package.json      # 依赖声明
└── README.md         # 使用说明
```

### 2. 定义工具

```typescript
// skills/postgres-skill/tools/query.ts
import { z } from 'zod';
import type { Tool } from '@rika-agent/shared';

export function createQueryTool(pool: Pool): Tool {
  return {
    name: 'pg_query',
    description: '对 PostgreSQL 数据库执行只读 SELECT 查询',
    parameters: z.object({
      sql: z.string().min(1, 'SQL 不能为空'),
      params: z.array(z.unknown()).optional(),
    }),
    isReadOnly: true,
    isConcurrencySafe: false,

    validateInput(input) {
      const trimmed = input.sql.trim().toUpperCase();
      if (!trimmed.startsWith('SELECT') && !trimmed.startsWith('WITH')) {
        return { success: false, error: 'pg_query 只支持 SELECT/WITH 查询' };
      }
      return { success: true };
    },

    async execute(input) {
      const result = await pool.query(input.sql, input.params);
      return {
        rows: result.rows,
        rowCount: result.rowCount,
        durationMs: result.duration,
      };
    },
  };
}
```

```typescript
// skills/postgres-skill/tools/migrate.ts
import { z } from 'zod';
import type { Tool } from '@rika-agent/shared';

export function createMigrateTool(pool: Pool): Tool {
  return {
    name: 'pg_migrate',
    description: '执行数据库迁移（DDL 语句）',
    parameters: z.object({
      sql: z.string().min(1, 'SQL 不能为空'),
      migrationName: z.string().optional(),
    }),
    isReadOnly: false,
    isConcurrencySafe: false,

    isDestructive() {
      return true; // DDL 总是破坏性的
    },

    async execute(input) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(input.sql);

        if (input.migrationName) {
          await client.query(
            'INSERT INTO migrations (name, applied_at) VALUES ($1, NOW())',
            [input.migrationName]
          );
        }

        await client.query('COMMIT');
        return { success: true, migration: input.migrationName };
      } catch (err) {
        await client.query('ROLLBACK');
        return { success: false, error: String(err) };
      } finally {
        client.release();
      }
    },
  };
}
```

### 3. 入口文件

```typescript
// skills/postgres-skill/index.ts
import { createQueryTool } from './tools/query.js';
import { createMigrateTool } from './tools/migrate.js';
import type { Skill, SkillContext } from '@rika-agent/skill-system';

const systemPrompt = `
## PostgreSQL Skill
你有一个 PostgreSQL 数据库连接可用。使用以下工具：
- \`pg_query\`: 只读查询
- \`pg_migrate\`: 迁移操作

### 查询最佳实践
- 优先使用 JOIN 代替子查询
- 复杂查询使用 EXPLAIN ANALYZE 先检查性能
- 始终使用参数化查询，防止 SQL 注入
`;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Skill 默认导出
const postgresSkill: Skill = {
  name: 'postgres',
  version: '0.1.0',
  description: 'PostgreSQL 数据库交互 — 查询、迁移、管理',
  tools: [createQueryTool(pool), createMigrateTool(pool)],
  systemPrompt,
  requiredPermissions: ['db:read'],

  async onLoad(ctx: SkillContext) {
    console.log(`[skill] postgres 已加载，工具注册于 ${ctx.skillDir}`);
    // 验证数据库连接
    await pool.query('SELECT 1');
  },

  async onUnload() {
    console.log('[skill] postgres 卸载中，关闭连接池');
    await pool.end();
  },
};

export default postgresSkill;
```

### 4. 使用 Skill

```typescript
import { createSkillLoader } from '@rika-agent/skill-system';
import { createRegistry } from '@rika-agent/tool-system';

const loader = createSkillLoader();
const registry = createRegistry();

// 加载 skill
const skill = await loader.loadSkill('/path/to/skills/postgres-skill/index.ts');

// onLoad 自动注册工具
for (const tool of skill.tools) {
  registry.register(tool, 'skill');
}

// 注入系统提示词
const systemPrompt = `
${basePrompt}
${skill.systemPrompt ?? ''}
`;

// Agent 循环中使用
const agentLoop = createAgentLoop({
  config: { systemPrompt },
  tools: registry.getEnabled(),
  // ...
});
```

### 5. 带 MCP 的 Skill

Skill 也可以封装 MCP 服务器，自动将远程工具注册到本地：

```typescript
// skills/deploy-skill/index.ts
import type { Skill, SkillContext } from '@rika-agent/skill-system';
import { createMcpSession } from '@rika-agent/mcp-client';

const deploySkill: Skill = {
  name: 'deploy',
  version: '0.1.0',
  description: '云部署能力 — 管理部署、版本、回滚',
  tools: [],
  mcpServers: [
    {
      name: 'kubernetes',
      command: 'npx',
      args: ['-y', '@mcp/server-kubernetes'],
      transport: 'stdio',
    },
  ],
  requiredPermissions: ['deploy:write'],

  async onLoad(ctx: SkillContext) {
    for (const config of this.mcpServers!) {
      const session = createMcpSession(config);
      await session.connect();

      const tools = await session.listTools();
      for (const def of tools) {
        ctx.registerTool({
          name: `deploy_${def.name}`,
          description: def.description,
          parameters: jsonSchemaToZod(def.inputSchema),
          isReadOnly: false,
          isConcurrencySafe: false,
          async execute(input) {
            return session.callTool(def.name, input);
          },
        });
      }
    }
  },
};

export default deploySkill;
```

## 最佳实践

1. **单一职责**：每个 skill 专注一个领域
2. **版本管理**：遵循 semver，变更及时更新版本号
3. **自包含**：将依赖声明在 skill 的 `package.json` 中
4. **善用 onLoad/onUnload**：连接池、文件句柄等资源及时释放
5. **声明权限**：通过 `requiredPermissions` 明确 skill 的安全需求
6. **系统提示词**：提示词应清晰说明工具用法和约束
7. **MCP 封装**：使用 MCP 服务器标准接口，避免自定义协议
8. **测试覆盖**：每个工具至少包含单元测试和集成测试

Skill 系统使 rika-agent 的能力可以按需扩展。结合 [工具系统](./tool-system.md) 的注册模式和 [MCP 集成](./mcp-integration.md) 的外部能力，Skill 是功能复用的最佳单元。
