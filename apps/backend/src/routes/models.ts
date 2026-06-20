import { Hono } from 'hono';

const modelsRoute = new Hono();

export interface ModelProvider {
  id: string;
  name: string;
  models: string[];
}

function getModels(): ModelProvider[] {
  return [
    {
      id: 'openai',
      name: 'OpenAI',
      models: ['gpt-4.1', 'gpt-4.1-mini', 'gpt-4o-mini', 'o3-mini', 'o1'],
    },
    {
      id: 'anthropic',
      name: 'Anthropic',
      models: ['claude-opus-4-8', 'claude-sonnet-4-6', 'claude-haiku-4-5'],
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      models: ['deepseek-v4-pro', 'deepseek-v4-flash'],
    },
  ];
}

modelsRoute.get('/models', (c) => {
  return c.json({ providers: getModels() });
});

export { modelsRoute };
