/**
 * @rika-agent/agent-engine
 *
 * 核心 ReAct Agent 循环 — AsyncGenerator 模式。
 * 纯逻辑，无 I/O。可与任何传输组合。
 */

export { createAgentLoop } from './react-loop.js';
export type { AgentParams, AgentLoop } from './types.js';
