/**
 * @rika-agent/tool-system
 *
 * 工具抽象层，采用默认安全的 fail-closed 机制。
 * 注册表、内置工具及 MCP 工具封装。
 */

export { createRegistry } from './registry.js';
export type { ToolRegistry } from './registry.js';
export { getDefaultTools } from './built-in/index.js';
