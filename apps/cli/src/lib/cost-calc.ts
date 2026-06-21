/**
 * Cost per 1K tokens in USD (approximate)
 */
const RATES: Record<string, { input: number; output: number }> = {
  'gpt-4.1': { input: 0.01, output: 0.03 },
  'gpt-4.1-mini': { input: 0.004, output: 0.016 },
  'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
  'deepseek-v4-flash': { input: 0.0003, output: 0.0012 },
  'deepseek-v4-pro': { input: 0.002, output: 0.008 },
  'claude-sonnet-4-6': { input: 0.003, output: 0.015 },
  'claude-opus-4-8': { input: 0.005, output: 0.025 },
  'claude-haiku-4-5': { input: 0.001, output: 0.005 },
};

export function estimateCost(model: string, inputTokens: number, outputTokens: number): number {
  const rates = RATES[model];
  if (!rates) return 0;
  return (inputTokens / 1000) * rates.input + (outputTokens / 1000) * rates.output;
}

export function formatCost(cost: number): string {
  if (cost < 0.001) return '<$0.001';
  return `$${cost.toFixed(4)}`;
}
