/**
 * Tool 接口类型
 * 默认 Fail-Closed: isReadOnly=false, isConcurrencySafe=false.
 */

import type { z } from 'zod';

export interface Tool<TInput = unknown, TOutput = unknown> {
  /** 工具唯一名称 */
  name: string;

  /** 面向 LLM 的可读描述 */
  description: string;

  /** 输入验证的 Zod schema */
  parameters: z.ZodSchema<TInput>;

  /** 默认 false (需要权限) */
  isReadOnly: boolean;

  /** 默认 false (串行执行) */
  isConcurrencySafe: boolean;

  /** 执行前验证输入 */
  validateInput?(input: unknown): ValidationResult;

  /** 工具级权限检查 */
  checkPermissions?(
    input: TInput,
    context: PermissionContext
  ): PermissionResult;

  /** 检查输入是否具有破坏性 */
  isDestructive?(input: TInput): boolean;

  /** 执行工具 */
  execute(input: TInput, context: ToolContext): Promise<TOutput>;

  /** 可选的清理操作 */
  cleanup?(context: ToolContext): Promise<void>;

  /** 结果最大字符数 (超限→磁盘持久化) */
  maxResultSizeChars?: number;
}

export interface ToolContext {
  sessionId: string;
  workingDirectory: string;
  env: Record<string, string>;
  signal: AbortSignal;
}

export interface PermissionContext {
  mode: PermissionMode;
  rules: PermissionRule[];
}

export interface ValidationResult {
  success: boolean;
  error?: string;
}

export type PermissionResult =
  | { type: 'allow' }
  | { type: 'deny'; reason: string }
  | { type: 'ask'; message: string }
  | { type: 'passthrough' };

export type PermissionMode =
  | 'default'
  | 'acceptEdits'
  | 'plan'
  | 'auto'
  | 'dontAsk'
  | 'bypassPermissions';

export interface PermissionRule {
  id: string;
  pattern: string;
  effect: 'allow' | 'deny' | 'ask';
  toolName: string;
  source: 'project' | 'user' | 'policy';
}

export interface ToolRegistration {
  tool: Tool;
  source: 'builtin' | 'mcp' | 'skill';
  enabled: boolean;
}
