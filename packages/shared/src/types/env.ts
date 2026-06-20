/**
 * 环境配置类型
 */

export interface EnvConfig {
  /** OpenAI API 密钥 */
  OPENAI_API_KEY?: string;
  /** OpenAI 自定义端点 */
  OPENAI_BASE_URL?: string;
  /** Anthropic API 密钥 */
  ANTHROPIC_API_KEY?: string;
  /** Anthropic 自定义端点 */
  ANTHROPIC_BASE_URL?: string;
  /** DeepSeek API 密钥 */
  DEEPSEEK_API_KEY?: string;
  /** DeepSeek 自定义端点 */
  DEEPSEEK_BASE_URL?: string;
  /** 默认 LLM 提供商 */
  DEFAULT_PROVIDER?: string;
  /** 默认模型 ID */
  DEFAULT_MODEL?: string;
  /** 服务端口 */
  PORT?: string;
}
