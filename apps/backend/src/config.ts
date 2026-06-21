/**
 * @rika-agent/backend — 配置加载模块。
 *
 * 从 .env 文件和环境变量加载运行时配置，
 * 并转换为 {@link AgentConfig} 供 Agent 引擎使用。
 */

import dotenv from 'dotenv';
import type { AgentConfig, EnvConfig } from '@rika-agent/shared';

/**
 * 运行时配置，直接从环境变量映射而来。
 */
export interface RuntimeConfig {
  /** OpenAI API 密钥 */
  openaiApiKey?: string;
  /** Anthropic API 密钥 */
  anthropicApiKey?: string;
  /** DeepSeek API 密钥 */
  deepseekApiKey?: string;
  /** OpenAI 自定义端点 */
  openaiBaseUrl?: string;
  /** Anthropic 自定义端点 */
  anthropicBaseUrl?: string;
  /** DeepSeek 自定义端点 */
  deepseekBaseUrl?: string;
  /** 默认 LLM 提供商 */
  defaultProvider: string;
  /** 默认模型 ID */
  defaultModel: string;
  /** 服务监听端口 */
  port: number;
}

/**
 * 加载 .env 文件并解析环境变量为 {@link RuntimeConfig}。
 *
 * 调用 `dotenv.config()` 加载 `.env` 文件（若存在），
 * 然后从 `process.env` 读取所有已知配置项。
 * 缺失的字符串值保持 `undefined`，数字和枚举提供默认值。
 */
export function loadConfig(): RuntimeConfig {
  dotenv.config();

  const env = process.env as unknown as EnvConfig;

  return {
    openaiApiKey: env.OPENAI_API_KEY,
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    deepseekApiKey: env.DEEPSEEK_API_KEY,
    openaiBaseUrl: env.OPENAI_BASE_URL,
    anthropicBaseUrl: env.ANTHROPIC_BASE_URL,
    deepseekBaseUrl: env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    defaultProvider: env.DEFAULT_PROVIDER || 'deepseek',
    defaultModel: env.DEFAULT_MODEL || 'deepseek-v4-flash',
    port: parseInt(env.PORT || '3000', 10),
  };
}

/**
 * 将 {@link RuntimeConfig} 转为 Agent 引擎所需的 {@link AgentConfig}。
 *
 * 根据 `defaultProvider` 选择对应的 API 密钥和端点，
 * 若密钥缺失则抛出错误（避免启动后才发现无法调用 LLM）。
 *
 * @throws 当所选提供商的 API 密钥未配置时
 */
export function createAgentConfig(
  runtime: RuntimeConfig,
  overrides?: Partial<AgentConfig>,
): AgentConfig {
  const provider = overrides?.provider || runtime.defaultProvider;
  const apiKey =
    overrides?.apiKey ||
    (provider === 'openai'
      ? runtime.openaiApiKey
      : provider === 'anthropic'
        ? runtime.anthropicApiKey
        : provider === 'deepseek'
          ? runtime.deepseekApiKey
          : undefined);
  const baseUrl =
    overrides?.baseUrl ||
    (provider === 'openai'
      ? runtime.openaiBaseUrl
      : provider === 'anthropic'
        ? runtime.anthropicBaseUrl
        : provider === 'deepseek'
          ? runtime.deepseekBaseUrl
          : undefined);

  if (!apiKey) {
    const keyName = `${provider.toUpperCase()}_API_KEY`;
    throw new Error(
      `缺少提供商 "${provider}" 的 API 密钥。请在 .env 文件中设置 ${keyName}`,
    );
  }

  return {
    provider,
    model: overrides?.model || runtime.defaultModel,
    apiKey,
    baseUrl,
    maxTokens: overrides?.maxTokens || 4096,
    systemPrompt:
      overrides?.systemPrompt ||
      '你是一个有用的 AI 编程助手。你可以使用工具来读取文件、执行命令等。',
    temperature: overrides?.temperature ?? 0.7,
    reasoningDepth: overrides?.reasoningDepth,
  };
}
