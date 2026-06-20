/**
 * @rika-agent/mcp-client
 *
 * MCP（模型上下文协议）客户端实现。
 * 基于 JSON-RPC 2.0 协议，用于连接 MCP 服务器。
 *
 * 原语：
 *  - Tools: 服务器暴露的可执行函数
 *  - Resources: 用于上下文的结构化数据
 *  - Prompts: 模板消息
 *  - Sampling: 服务器发起的 LLM 请求
 */

export type * from './types.js';
export { createMcpSession } from './session.js';
