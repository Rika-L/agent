/**
 * 7 步权限流水线。
 *
 * 参考：Claude Code 的 hasPermissionsToUseToolInner()
 *
 * 步骤：
 *  1. Tool.checkPermissions() — 工具自有判断
 *  2a. 拒绝规则（最高优先级）
 *  2b. 询问规则
 *  2c. 允许规则（最低优先级）
 *  3. 模式转换（default/auto/acceptEdits/bypass/dontAsk）
 *  4. 自动分类器（仅 auto 模式）
 *  5. 策略限制（不可绕过）
 */

import type { PermissionMode, PermissionResult, PermissionRule, Tool } from '@rika-agent/shared';
import type { PermissionDecision, PermissionState } from './types.js';

export function createPermissionEngine() {
  async function evaluate(tool: Tool, input: unknown, state: PermissionState): Promise<PermissionDecision> {
    // 步骤 1：工具自身的权限检查
    const toolOpinion = tool.checkPermissions?.(input, { mode: state.mode, rules: state.rules });
    if (toolOpinion && toolOpinion.type !== 'passthrough') {
      return fromResult(toolOpinion, state.mode);
    }

    // 步骤 2：规则匹配（按优先级顺序）
    for (const rule of state.rules) {
      if (!matchesRule(rule, tool.name, input)) continue;
      if (rule.effect === 'deny') return { allowed: false, reason: `Denied by rule: ${rule.id}`, mode: state.mode };
      if (rule.effect === 'ask')
        return { allowed: true, reason: `Ask permission for rule: ${rule.id}`, mode: state.mode };
      if (rule.effect === 'allow') break; // 允许规则优先级最低
    }

    // 步骤 3：模式转换
    switch (state.mode) {
      case 'bypassPermissions':
        return { allowed: true, reason: 'Bypass mode', mode: state.mode };
      case 'plan':
        if (tool.isReadOnly) return { allowed: true, reason: 'Plan mode: read-only tool', mode: state.mode };
        return { allowed: false, reason: 'Plan mode: write tool denied', mode: state.mode };
      case 'acceptEdits':
        if (tool.isReadOnly || !tool.isDestructive?.(input)) {
          return { allowed: true, reason: 'AcceptEdits mode: auto-allowed', mode: state.mode };
        }
        return { allowed: true, reason: 'Ask in AcceptEdits mode', mode: state.mode };
      case 'dontAsk':
        return { allowed: false, reason: 'DontAsk mode: denied by default', mode: state.mode };
      default:
        return { allowed: true, reason: 'Default mode: proceed', mode: state.mode };
    }
  }

  return { evaluate };
}

function fromResult(result: PermissionResult, mode: PermissionMode): PermissionDecision {
  switch (result.type) {
    case 'allow':
      return { allowed: true, reason: 'Tool allowed', mode };
    case 'deny':
      return { allowed: false, reason: result.reason, mode };
    case 'ask':
      return { allowed: true, reason: result.message, mode };
    default:
      return { allowed: true, reason: 'Passthrough', mode };
  }
}

function matchesRule(rule: PermissionRule, toolName: string, _input: unknown): boolean {
  // 简单的模式匹配（当前实现）
  if (rule.toolName === '*' || rule.toolName === toolName) return true;
  return toolName.startsWith(rule.toolName.replace('*', ''));
}
