/**
 * LLM Provider 抽象层类型
 *
 * 定义统一的 Provider 接口，支持 OpenAI、Anthropic 等。
 * 默认 Fail-Closed: 未实现的方法返回错误而非静默忽略。
 */

import type { Message, Tool } from '@rika-agent/shared';

export interface ProviderConfig {
  /** API 密钥 */
  apiKey: string;
  /** 自定义端点 URL */
  baseUrl?: string;
  /** 模型标识 (如 claude-sonnet-4-20250514) */
  model: string;
  /** 温度参数 (0-1) */
  temperature?: number;
  /** 最大输出 token 数 */
  maxTokens?: number;
  /** 推理深度 */
  reasoningDepth?: number;
}

export interface LLMResponse {
  /** 生成的文本内容 */
  content: string;
  /** 工具调用列表 (如有) */
  toolCalls?: Array<{
    id: string;
    name: string;
    input: Record<string, unknown>;
  }>;
  /** 结束原因 */
  finishReason: 'stop' | 'tool_use' | 'error';
  /** Token 用量 (如可用) */
  usage?: { promptTokens: number; completionTokens: number };
}

export interface LLMProvider {
  /**
   * 生成 LLM 响应。
   * @param messages - 消息历史
   * @param tools - 可用工具列表
   * @param config - Provider 配置
   */
  generate(
    messages: Message[],
    tools: Tool[],
    config: ProviderConfig,
  ): Promise<LLMResponse>;
}
