/**
 * Provider 注册表
 *
 * 根据 provider 名称返回对应的 LLM Provider 实例。
 * Fail-Closed: 未知 provider 抛出错误而非返回 null。
 */

import type { LLMProvider } from './types.js';
import { createAnthropicProvider } from './anthropic.js';
import { createOpenAIProvider } from './openai.js';

export type { LLMProvider, LLMResponse, ProviderConfig } from './types.js';
export { createAnthropicProvider } from './anthropic.js';
export { createOpenAIProvider } from './openai.js';

/**
 * 根据 provider 名称创建对应的 LLM Provider 实例。
 *
 * @param provider - 提供者名称 (anthropic | openai)
 * @throws 未知 provider 名称时抛出错误
 */
export function createProvider(provider: string): LLMProvider {
  switch (provider) {
    case 'anthropic':
      return createAnthropicProvider();
    case 'openai':
      return createOpenAIProvider();
    case 'deepseek':
      return createOpenAIProvider();
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}
