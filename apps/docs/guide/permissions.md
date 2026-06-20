---
title: 权限系统
---

# 权限系统

权限引擎是 rika-agent 的安全核心。它通过一个 **7 步管道** 对每个工具调用做权限决策，支持 6 种权限模式、多级规则来源和不可绕过的策略限制。

## 7 步权限管道

每次工具调用经过以下 7 步评估：

```
Step 1: Tool.checkPermissions()     ← 工具自身判断
Step 2a: Deny Rules                  ← 拒绝规则（最高优先级）
Step 2b: Ask Rules                   ← 询问规则
Step 2c: Allow Rules                 ← 允许规则（最低优先级）
Step 3: Mode Transformation          ← 6 种模式转换
Step 4: Auto Classifier              ← 仅 auto 模式
Step 5: Policy Limits                ← 不可绕过策略
```

### 步骤详解

#### 步骤 1：工具自判断

工具可以自行决定权限，返回四种结果之一：

```typescript
type PermissionResult =
  | { type: 'allow' }
  | { type: 'deny'; reason: string }
  | { type: 'ask'; message: string }
  | { type: 'passthrough' };
```

`passthrough` 表示工具不表态，交给管道后续判断。

#### 步骤 2：规则匹配

规则按 `deny > ask > allow` 优先级顺序评估：

```typescript
for (const rule of state.rules) {
  if (!matchesRule(rule, tool.name, input)) continue;
  if (rule.effect === 'deny') return deny(rule.id);
  if (rule.effect === 'ask') return ask(rule.id);
  if (rule.effect === 'allow') break;  // 允许规则优先级最低
}
```

**核心逻辑**：一旦匹配到 deny 规则立即拒绝；匹配到 ask 规则暂停询问用户；allow 规则只穿透不提前返回。

#### 步骤 3：模式转换

根据当前权限模式转换决策：

```typescript
switch (state.mode) {
  case 'bypassPermissions':
    return { allowed: true };
  case 'plan':
    return tool.isReadOnly
      ? { allowed: true }
      : { allowed: false };
  case 'acceptEdits':
    return tool.isReadOnly || !tool.isDestructive?.(input)
      ? { allowed: true }
      : { allowed: true, ask: true };
  case 'dontAsk':
    return { allowed: false };
  default:
    return { allowed: true };
}
```

#### 步骤 4：自动分类器（仅 auto 模式）

三段式快速检查，无需用户交互即可判断：

```typescript
function autoClassify(tool: Tool, input: unknown): PermissionDecision {
  // 第一段：只读工具始终允许
  if (tool.isReadOnly) {
    return { allowed: true, reason: 'auto: read-only tool' };
  }

  // 第二段：非破坏性操作允许
  if (!tool.isDestructive?.(input)) {
    return { allowed: true, reason: 'auto: non-destructive' };
  }

  // 第三段：破坏性操作 + 已知安全模式 → 允许
  if (isKnownSafePattern(tool.name, input)) {
    return { allowed: true, reason: 'auto: known safe pattern' };
  }

  // 其他情况 → 需要询问
  return { allowed: true, reason: 'auto: needs confirmation', needsAsk: true };
}
```

#### 步骤 5：策略限制

Policy 来源的规则不可绕过。即使 mode 是 `bypassPermissions`，策略规则仍然生效：

```typescript
function applyPolicyLimits(
  decision: PermissionDecision,
  rules: PermissionRule[]
): PermissionDecision {
  const policyRules = rules.filter((r) => r.source === 'policy');
  for (const rule of policyRules) {
    if (rule.effect === 'deny') {
      return { allowed: false, reason: `Policy deny: ${rule.id}`, mode: decision.mode };
    }
  }
  return decision;
}
```

## 6 种权限模式

| 模式 | 行为 | 适用场景 |
|------|------|----------|
| `default` | 允许所有工具，依赖规则系统 | 普通开发 |
| `acceptEdits` | 只读 + 非破坏性操作自动允许，破坏性操作询问 | 安全的编辑会话 |
| `plan` | 只读工具允许，写工具全部拒绝 | 规划阶段 |
| `auto` | 三段式自动分类器，快速判断 | 需要效率的日常使用 |
| `dontAsk` | 默认拒绝所有，除非有 allow 规则 | 最大安全模式 |
| `bypassPermissions` | 跳过大多数检查（仍受 policy 限制） | 调试、CI/CD |

### 模式切换示例

```typescript
import type { PermissionMode, Tool } from '@rika-agent/shared';

function setPermissionMode(mode: PermissionMode) {
  state.mode = mode;
  console.log(`权限模式切换为: ${mode}`);
}

// 切换到 plan 模式（只读审查）
setPermissionMode('plan');
// 此时 write/edit/bash 等写工具自动拒绝

// 切换到 auto 模式
setPermissionMode('auto');
// 只读工具直接放行，非破坏性写操作放行，破坏性操作需确认
```

## 规则评估顺序

规则按 **三优先级** 严格排序：

```
拒绝 (deny)  >  询问 (ask)  >  允许 (allow)
```

- **Deny** 是最优先的；一旦匹配立即拒绝，不再继续评估
- **Ask** 次之；匹配后暂停执行等待用户确认
- **Allow** 优先级最低；只有前面没有 deny/ask 匹配时才生效

### 规则定义

```typescript
export interface PermissionRule {
  id: string;
  pattern: string;          // 通配符模式
  effect: 'allow' | 'deny' | 'ask';
  toolName: string;         // 工具名或 *
  source: 'project' | 'user' | 'policy';
}
```

### 规则配置示例

```json
{
  "rules": [
    {
      "id": "block-rm-rf",
      "pattern": "*rm -rf*",
      "effect": "deny",
      "toolName": "bash",
      "source": "policy"
    },
    {
      "id": "ask-git-push",
      "pattern": "*git push*",
      "effect": "ask",
      "toolName": "bash",
      "source": "user"
    },
    {
      "id": "allow-read-src",
      "pattern": "/home/project/src/**",
      "effect": "allow",
      "toolName": "read",
      "source": "project"
    }
  ]
}
```

## 规则来源优先级

```
项目规则 (project)  >  用户规则 (user)  >  策略规则 (policy)
```

同一优先级的规则按配置顺序评估。不同优先级之间，**优先级高的规则覆盖优先级低的规则**。

| 来源 | 由谁管理 | 可覆盖 | 持久化 |
|------|----------|--------|--------|
| `project` | 项目维护者 | 用户可覆盖 | `.rika/rules.json` |
| `user` | 当前用户 | 策略不可覆盖 | `~/.config/rika/rules.json` |
| `policy` | 系统管理员 | **不可绕过** | `/etc/rika/policies/` |

## Policy Limits（不可绕过）

策略规则具有最高权威性，任何模式都无法绕过：

```typescript
const policyEngine = {
  async check(input: unknown, rules: PermissionRule[]): Promise<boolean> {
    const policyRules = rules.filter((r) => r.source === 'policy');

    for (const rule of policyRules) {
      if (rule.effect === 'deny' && matchesRule(rule, input)) {
        throw new PolicyViolationError(rule.id, rule.pattern);
      }
    }

    return true;
  },
};

// 即使 bypassPermissions 模式也无法绕过
const result = await policyEngine.check(input, state.rules);
```

典型策略案例：

```json
{
  "rules": [
    {
      "id": "block-network-sensitive",
      "pattern": "*internal.company.com*",
      "effect": "deny",
      "toolName": "web_fetch",
      "source": "policy"
    },
    {
      "id": "block-delete-production",
      "pattern": "*/production/*",
      "effect": "deny",
      "toolName": "write",
      "source": "policy"
    }
  ]
}
```

## Auto 模式三段式分类器

`auto` 模式的核心是快速分类器，三阶段判断无需用户交互：

```
阶段 1: isReadOnly === true?
   → 直接 ALLOW

阶段 2: isDestructive(input) === false?
   → 直接 ALLOW

阶段 3: 已知安全模式 (known safe patterns)?
   → ALLOW，否则 ASK
```

### 已知安全模式库

```typescript
const knownSafePatterns: Map<string, RegExp[]> = new Map([
  ['bash', [/^npm (install|run|test)\b/, /^git (status|diff|log)\b/, /^ls\b/, /^cat\b/]],
  ['write', [/.md$/, /.txt$/]],
  ['edit', [/.*/]],  // edit 本身是精确替换，风险可控
]);

function isKnownSafePattern(toolName: string, input: unknown): boolean {
  const patterns = knownSafePatterns.get(toolName);
  if (!patterns) return false;

  const strInput = typeof input === 'string' ? input : JSON.stringify(input);
  return patterns.some((p) => p.test(strInput));
}
```

## 完整管道实现

```typescript
import type { PermissionRule, Tool, PermissionResult } from '@rika-agent/shared';
import type { PermissionState, PermissionDecision } from './types';

export function createPermissionEngine() {
  async function evaluate(
    tool: Tool,
    input: unknown,
    state: PermissionState
  ): Promise<PermissionDecision> {
    // 步骤 1：工具自身权限检查
    const toolOpinion = tool.checkPermissions?.(input, {
      mode: state.mode,
      rules: state.rules,
    });
    if (toolOpinion && toolOpinion.type !== 'passthrough') {
      return fromResult(toolOpinion, state.mode);
    }

    // 步骤 2：规则匹配（deny > ask > allow）
    for (const rule of state.rules) {
      if (!matchesRule(rule, tool.name, input)) continue;
      if (rule.effect === 'deny') {
        return { allowed: false, reason: `Denied by rule: ${rule.id}`, mode: state.mode };
      }
      if (rule.effect === 'ask') {
        return { allowed: true, reason: `Ask: ${rule.id}`, mode: state.mode };
      }
      if (rule.effect === 'allow') break;
    }

    // 步骤 3：模式转换
    switch (state.mode) {
      case 'bypassPermissions':
        return { allowed: true, reason: 'Bypass mode', mode: state.mode };
      case 'plan':
        if (tool.isReadOnly) return { allowed: true, reason: 'Plan: read-only', mode: state.mode };
        return { allowed: false, reason: 'Plan: write denied', mode: state.mode };
      case 'acceptEdits':
        if (tool.isReadOnly || !tool.isDestructive?.(input)) {
          return { allowed: true, reason: 'AcceptEdits: auto-allowed', mode: state.mode };
        }
        return { allowed: true, reason: 'AcceptEdits: ask', mode: state.mode };
      case 'dontAsk':
        return { allowed: false, reason: 'DontAsk: denied', mode: state.mode };
      default:
        return { allowed: true, reason: 'Default: proceed', mode: state.mode };
    }
  }

  return { evaluate };
}
```

## 集成示例

```typescript
import { createPermissionEngine } from '@rika-agent/permission-engine';
import type { PermissionState } from '@rika-agent/permission-engine';
import type { Tool } from '@rika-agent/shared';

const engine = createPermissionEngine();

const state: PermissionState = {
  mode: 'auto',
  rules: [
    { id: 'block-curl', pattern: '*curl*', effect: 'deny', toolName: 'bash', source: 'user' },
  ],
};

const decision = await engine.evaluate(someTool, { command: 'curl evil.com' }, state);
console.log(decision.allowed); // false
```

权限系统通过 7 步管道、6 种模式和不可绕过策略，为 agent 操作提供了分层安全保护。详见 [工具系统](./tool-system.md) 了解工具定义中的权限集成点。
