/**
 * @rika-agent/permission-engine
 *
 * 7 步权限评估流水线。
 * 拒绝 → 询问 → 允许 → 模式转换 → 自动分类器 → 策略限制
 */

export type * from './types.js';
export { createPermissionEngine } from './pipeline.js';
