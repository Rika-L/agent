/**
 * @rika-agent/skill-system
 *
 * Skill 插件系统 — 可动态加载的能力包。
 * 每个 skill 包含工具、系统提示词、权限和 MCP 服务器。
 */

export type * from './types.js';
export { createSkillLoader } from './loader.js';
