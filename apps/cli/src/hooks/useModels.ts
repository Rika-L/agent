import { useEffect, useState } from 'react';

export interface ModelProvider {
  id: string;
  name: string;
  models: string[];
}

export interface UseModelsReturn {
  providers: ModelProvider[];
  loading: boolean;
  error: string | null;
}

const FALLBACK_PROVIDERS: ModelProvider[] = [
  { id: 'openai', name: 'OpenAI', models: ['gpt-4.1', 'gpt-4.1-mini', 'gpt-4o-mini', 'o3-mini', 'o1'] },
  { id: 'anthropic', name: 'Anthropic', models: ['claude-opus-4-8', 'claude-sonnet-4-6', 'claude-haiku-4-5'] },
  { id: 'deepseek', name: 'DeepSeek', models: ['deepseek-v4-pro', 'deepseek-v4-flash'] },
];

const BASE_URL = 'http://localhost:3000';

export function useModels(baseUrl = BASE_URL): UseModelsReturn {
  const [providers, setProviders] = useState<ModelProvider[]>(FALLBACK_PROVIDERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchModels() {
      try {
        const res = await fetch(`${baseUrl}/api/v1/models`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { providers: ModelProvider[] };
        if (!cancelled && data.providers?.length) {
          setProviders(data.providers);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '获取模型列表失败');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchModels();
    return () => {
      cancelled = true;
    };
  }, [baseUrl]);

  return { providers, loading, error };
}
