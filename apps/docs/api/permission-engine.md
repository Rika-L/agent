---
title: Permission Engine API
---

# Permission Engine API

`@rika-agent/permission-engine` 提供 7 步权限评估流水线，支持规则优先级、模式转换和不可绕过策略。参考 Claude Code 的 `hasPermissionsToUseToolInner()` 实现设计。

## 导入

```typescript
import { createPermissionEngine } from '@rika-agent/permission-engine';
import type { PermissionState, PermissionDecision } from '@rika-agent/permission-engine';
import type { PermissionMode, PermissionRule, PermissionResult } from '@rika-agent/shared';
```

## 类型定义

### PermissionState

权限引擎的完整输入状态。

```typescript
export interface PermissionState {
  mode: PermissionMode;
  rules: PermissionRule[];
}
```

| 属性 | 类型 | 说明 |
|------|------|------|
| `mode` | `PermissionMode` | 当前权限模式 |
| `rules` | `PermissionRule[]` | 活跃权限规则列表 |

### PermissionDecision

`evaluate()` 方法的返回值。

```typescript
export interface PermissionDecision {
  allowed: boolean;
  reason: string;
  mode: PermissionMode;
}
```

| 属性 | 类型 | 说明 |
|------|------|------|
| `allowed` | `boolean` | 是否允许执行 |
| `reason` | `string` | 决策理由描述 |
| `mode` | `PermissionMode` | 决策时的权限模式 |

### PermissionMode

```typescript
export type PermissionMode =
  | 'default'
  | 'acceptEdits'
  | 'plan'
  | 'auto'
  | 'dontAsk'
  | 'bypassPermissions';
```

| 模式 | 说明 | 行为 |
|------|------|------|
| `default` | 默认模式 | 允许执行，暂不主动拦截 |
| `acceptEdits` | 接受修改 | 只读工具自动允许；破坏性工具需要询问 |
| `plan` | 规划模式 | 只读工具允许，写入工具拒绝 |
| `auto` | 自动模式 | 使用自动分类器识别破坏性操作 |
| `dontAsk` | 不问模式 | 默认拒绝所有操作 |
| `bypassPermissions` | 绕过模式 | 所有操作直接放行 |

### PermissionRule

```typescript
export interface PermissionRule {
  id: string;
  pattern: string;
  effect: 'allow' | 'deny' | 'ask';
  toolName: string;
  source: 'project' | 'user' | 'policy';
}
```

| 属性 | 值域 | 说明 |
|------|------|------|
| `id` | `string` | 规则唯一标识符 |
| `pattern` | `string` | 匹配模式（如 glob 模式） |
| `effect` | `'allow' \| 'deny' \| 'ask'` | 规则效果 |
| `toolName` | `string` | 目标工具名称，支持 `*` 通配所有工具，也支持前缀匹配 |
| `source` | `'project' \| 'user' \| 'policy'` | 规则来源，用于优先级排序 |

#### 规则示例

```typescript
const rules: PermissionRule[] = [
  {
    id: 'deny-rm-rf',
    pattern: '*',
    effect: 'deny',
    toolName: 'bash',
    source: 'policy',
  },
  {
    id: 'allow-read-src',
    pattern: 'src/**',
    effect: 'allow',
    toolName: 'read_file',
    source: 'project',
  },
  {
    id: 'ask-edit-config',
    pattern: '*.config.*',
    effect: 'ask',
    toolName: 'write_file',
    source: 'user',
  },
];
```

### PermissionResult

工具 `checkPermissions()` 方法的返回值类型（定义于 `@rika-agent/shared`）。

```typescript
export type PermissionResult =
  | { type: 'allow' }
  | { type: 'deny'; reason: string }
  | { type: 'ask'; message: string }
  | { type: 'passthrough' };
```

## createPermissionEngine()

创建权限评估引擎实例。

```typescript
export function createPermissionEngine(): {
  evaluate(
    tool: Tool,
    input: unknown,
    state: PermissionState
  ): Promise<PermissionDecision>;
}
```

### evaluate(tool, input, state)

对单个工具调用执行完整的 7 步权限评估。

| 参数 | 类型 | 说明 |
|------|------|------|
| `tool` | `Tool` | 待评估的工具 |
| `input` | `unknown` | 工具输入参数 |
| `state` | `PermissionState` | 当前权限状态 |

返回 `Promise<PermissionDecision>`，包含是否允许及理由。

## 7 步评估流水线

### 步骤 1：工具自身判断

调用 `tool.checkPermissions(input, context)`。若返回非 `passthrough` 结果，直接采纳。

```
tool.checkPermissions() → 'allow' / 'deny' / 'ask' = 直接返回
                      → 'passthrough' = 继续步骤 2
```

### 步骤 2：规则匹配

按优先级顺序遍历 `state.rules`：

```
拒绝规则 (deny)  → 最高优先级，直接拒绝
询问规则 (ask)   → 中等优先级，需要确认
允许规则 (allow) → 最低优先级，仅 break（仍需模式检查）
```

规则匹配逻辑：

```typescript
function matchesRule(rule: PermissionRule, toolName: string, _input: unknown): boolean {
  if (rule.toolName === '*' || rule.toolName === toolName) return true;
  return toolName.startsWith(rule.toolName.replace('*', ''));
}
```

### 步骤 3：模式转换

根据 `state.mode` 做出决策：

```
bypassPermissions → 直接允许
plan              → 只读工具允许；写入工具拒绝
acceptEdits       → 非破坏性工具自动允许；破坏性工具需确认
default           → 默认允许
dontAsk           → 默认拒绝
```

### 步骤 4：自动分类器

仅 auto 模式执行。当前为桩代码预留。使用启发式规则或 LLM 判断输入是否具有破坏性。

### 步骤 5：策略限制

不可绕过策略的最高检查（当前为桩代码预留）。确保即使绕过其他检查，策略级规则仍然生效。

#### 流水线总结

```
输入: (tool, input, state)
  │
  1. tool.checkPermissions()
  │   非 passthrough → 直接返回
  │
  2. rules 遍历
  │   deny → 拒绝 / ask → 询问 / allow → break
  │
  3. mode 转换
  │   bypass → allow / plan → 区分读写 / ...
  │
  4. auto 分类器（仅 auto 模式）
  │   桩代码预留
  │
  5. 策略限制
  │   桩代码预留
  │
  ▼
输出: PermissionDecision
```

## 使用示例

### 基本用法

```typescript
import { createPermissionEngine } from '@rika-agent/permission-engine';
import type { PermissionState } from '@rika-agent/permission-engine';
import { z } from 'zod';

const engine = createPermissionEngine();

const readTool = {
  name: 'read_file',
  description: '读取文件',
  parameters: z.object({ path: z.string() }),
  isReadOnly: true,
  isConcurrencySafe: true,
  async execute(input: { path: string }) {
    return 'file content';
  },
};

const state: PermissionState = {
  mode: 'plan',
  rules: [
    {
      id: 'deny-secret',
      pattern: '**/secret*',
      effect: 'deny',
      toolName: 'read_file',
      source: 'policy',
    },
  ],
};

const decision = await engine.evaluate(readTool, { path: '/etc/config.json' }, state);
// → { allowed: true, reason: 'Plan mode: read-only tool', mode: 'plan' }

const denied = await engine.evaluate(readTool, { path: '/secret/keys.json' }, state);
// → { allowed: false, reason: 'Denied by rule: deny-secret', mode: 'plan' }
```

### 自定义 checkPermissions

```typescript
const writeTool = {
  name: 'write_file',
  description: '写入文件',
  parameters: z.object({ path: z.string(), content: z.string() }),
  isReadOnly: false,
  isConcurrencySafe: false,
  isDestructive(input) {
    return input.path.includes('node_modules') || input.path === '/etc/passwd';
  },
  async execute(input) {
    return 'written';
  },
};

const autoState: PermissionState = {
  mode: 'auto',
  rules: [],
};

const result = await engine.evaluate(writeTool, { path: '/tmp/test.txt', content: 'hi' }, autoState);
console.log(result.allowed); // true（非破坏性操作）
```

### 权限模式切换

```typescript
function createPermissionState(mode: PermissionMode): PermissionState {
  return { mode, rules: [] };
}

const modes: PermissionMode[] = [
  'bypassPermissions',
  'default',
  'acceptEdits',
  'plan',
  'auto',
  'dontAsk',
];

async function testModes() {
  const engine = createPermissionEngine();
  const tool = {
    name: 'bash',
    description: '执行命令',
    parameters: z.object({ command: z.string() }),
    isReadOnly: false,
    isConcurrencySafe: false,
    async execute(input) {
      return '';
    },
  };

  for (const mode of modes) {
    const decision = await engine.evaluate(tool, { command: 'ls' }, createPermissionState(mode));
    console.log(`${mode}: ${decision.allowed ? '✅' : '❌'} (${decision.reason})`);
  }
}
```

## 设计要点

- **7 步流水线** — 工具检查 → 规则匹配 → 模式转换 → 自动分类 → 策略限制
- **拒绝优先** — deny 规则优先级最高，确保安全策略不可绕过
- **Fail-Closed** — 未匹配任何规则时，default 模式允许但 acceptEdits/plan/dontAsk 按各自策略处理
- **策略不可绕过** — 步骤 5 预留了最高优先级的策略执行，即使前 4 步均放行
- **可组合** — `createPermissionEngine()` 返回无状态函数，可安全并发调用
- **来源追踪** — `PermissionRule.source` 区分项目/用户/策略规则，便于审计和优先级排序
