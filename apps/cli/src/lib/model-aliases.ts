/** 模型友好名称映射 */
const ALIASES: Record<string, string> = {
  // OpenAI
  'gpt-4.1': 'GPT-4.1',
  'gpt-4.1-mini': 'GPT-4.1 Mini',
  'gpt-4o-mini': 'GPT-4o Mini',
  'o3-mini': 'O3 Mini',
  'o1': 'O1',
  // Anthropic
  'claude-opus-4-8': 'Claude Opus 4.8',
  'claude-sonnet-4-6': 'Claude Sonnet 4.6',
  'claude-haiku-4-5': 'Claude Haiku 4.5',
  // DeepSeek
  'deepseek-v4-pro': 'DeepSeek V4 Pro',
  'deepseek-v4-flash': 'DeepSeek V4 Flash',
};

export function formatModel(model: string): string {
  return ALIASES[model] ?? model;
}

export function getProviderForModel(model: string): string {
  if (model.startsWith('gpt-') || model.startsWith('o')) return 'openai';
  if (model.startsWith('claude-')) return 'anthropic';
  if (model.startsWith('deepseek-')) return 'deepseek';
  return 'openai';
}
