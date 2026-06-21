import type React from 'react';
import { useEffect, useRef, useState } from 'react';

// Types
interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

interface ToolResult {
  toolCallId: string;
  output: unknown;
  isError: boolean;
}

interface DisplayMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
}

interface AgentSettings {
  provider: string;
  model: string;
  apiKey?: string;
  reasoningDepth?: number;
}

interface ModelProvider {
  id: string;
  name: string;
  models: string[];
}

// Simple markdown renderer for bold, code, lists
function renderMarkdown(text: string): React.ReactNode[] {
  if (!text) return [];
  const lines = text.split('\n');
  return lines.map((line, i) => {
    // Bold: **text**
    const parts = line.split(/(\*\*(.+?)\*\*|`(.+?)`)/g);
    const elements: React.ReactNode[] = [];
    let idx = 0;
    while (idx < parts.length) {
      if (parts[idx]?.startsWith('**') && parts[idx + 1]) {
        elements.push(<strong key={idx}>{parts[idx + 1]}</strong>);
        idx += 3;
      } else if (parts[idx] === '`' && parts[idx + 1]) {
        elements.push(
          <code key={idx} className="bg-elevated px-1 rounded">
            {parts[idx + 1]}
          </code>,
        );
        idx += 3;
      } else if (parts[idx]) {
        elements.push(<span key={idx}>{parts[idx]}</span>);
        idx++;
      } else idx++;
    }
    return (
      <div key={i} className={i > 0 ? 'mt-1' : ''}>
        {elements}
      </div>
    );
  });
}

export function App() {
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<AgentSettings>({
    provider: 'deepseek',
    model: 'deepseek-v4-flash',
    apiKey: '',
    reasoningDepth: 0,
  });
  const [modelProviders, setModelProviders] = useState<ModelProvider[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('rika-theme') as 'dark' | 'light') || 'dark';
  });
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    fetch('/api/v1/models')
      .then((r) => r.json())
      .then((data) => {
        if (data.providers) setModelProviders(data.providers);
      })
      .catch(() => {})
      .finally(() => setModelsLoading(false));
  }, []);

  // Save settings to localStorage
  useEffect(() => {
    localStorage.setItem('rika-settings', JSON.stringify(settings));
  }, [settings]);

  // Save messages to localStorage
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('rika-messages', JSON.stringify(messages.slice(-50)));
    }
  }, [messages]);

  // Load from localStorage on mount
  useEffect(() => {
    const savedSettings = localStorage.getItem('rika-settings');
    if (savedSettings) {
      try {
        setSettings(JSON.parse(savedSettings));
      } catch {}
    }
    const savedMessages = localStorage.getItem('rika-messages');
    if (savedMessages) {
      try {
        setMessages(JSON.parse(savedMessages));
      } catch {}
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    localStorage.setItem('rika-theme', theme);
  }, [theme]);

  async function sendMessage() {
    if (!input.trim() || streaming) return;
    const text = input;
    setInput('');
    setError(null);
    setMessages((prev) => [...prev, { id: `user_${Date.now()}`, role: 'user', content: text }]);
    setStreaming(true);

    const assistantId = `asst_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: assistantId, role: 'assistant', content: '', toolCalls: [], toolResults: [] },
    ]);

    try {
      const res = await fetch('/api/v1/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, settings }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const reader = res.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        let currentEvent = '';
        for (const line of lines) {
          if (line.startsWith('event: ')) currentEvent = line.slice(7).trim();
          else if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              if (currentEvent === 'delta') {
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + data.content } : m)),
                );
              } else if (currentEvent === 'tool_use') {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId && m.toolCalls ? { ...m, toolCalls: [...m.toolCalls, data.toolCall] } : m,
                  ),
                );
              } else if (currentEvent === 'tool_result') {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId && m.toolResults
                      ? {
                          ...m,
                          toolResults: [
                            ...m.toolResults,
                            { toolCallId: data.toolCallId, output: data.result.output, isError: data.result.isError },
                          ],
                        }
                      : m,
                  ),
                );
              } else if (currentEvent === 'error') {
                setError(data.message || 'LLM 调用失败');
              }
            } catch {}
            currentEvent = '';
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '连接失败';
      setError(msg);
    } finally {
      setStreaming(false);
    }
  }

  if (showSettings) {
    return (
      <div className="flex flex-col h-screen max-w-xl mx-auto p-4 space-y-4">
        <h2 className="text-lg font-bold">设置</h2>
        <div className="space-y-3">
          <div>
            <label className="block text-sm opacity-70 mb-1">AI 提供商</label>
            <select
              className="w-full bg-surface rounded-lg px-3 py-2"
              value={settings.provider}
              onChange={(e) => {
                const p = e.target.value;
                const firstModel = modelProviders.find((mp) => mp.id === p)?.models[0];
                setSettings((s) => ({ ...s, provider: p, model: firstModel ?? s.model }));
              }}
            >
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="deepseek">DeepSeek</option>
            </select>
          </div>
          <div>
            <label className="block text-sm opacity-70 mb-1">模型</label>
            {modelsLoading ? (
              <div className="bg-surface rounded-lg px-3 py-2 text-sm opacity-70">加载中...</div>
            ) : modelProviders.length > 0 ? (
              <select
                className="w-full bg-surface rounded-lg px-3 py-2"
                value={settings.model}
                onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
              >
                {modelProviders
                  .find((p) => p.id === settings.provider)
                  ?.models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
              </select>
            ) : (
              <input
                className="w-full bg-surface rounded-lg px-3 py-2"
                value={settings.model}
                onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
              />
            )}
          </div>
          <div>
            <label className="block text-sm opacity-70 mb-1">API 密钥 (留空使用 .env)</label>
            <input
              className="w-full bg-surface rounded-lg px-3 py-2"
              type="password"
              value={settings.apiKey}
              onChange={(e) => setSettings((s) => ({ ...s, apiKey: e.target.value }))}
            />
          </div>
          <div>
            <label className="block text-sm opacity-70 mb-1">推理深度</label>
            <select
              className="w-full bg-surface rounded-lg px-3 py-2"
              value={settings.reasoningDepth ?? 0}
              onChange={(e) => setSettings((s) => ({ ...s, reasoningDepth: Number.parseInt(e.target.value) }))}
            >
              <option value={0}>关闭</option>
              <option value={1}>低</option>
              <option value={2}>中</option>
              <option value={3}>高</option>
              <option value={4}>深度思考</option>
            </select>
          </div>
        </div>
        <button className="bg-accent rounded-lg px-4 py-2 mt-4" onClick={() => setShowSettings(false)}>
          返回
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen max-w-3xl mx-auto">
      <header className="border-b border-default p-4 flex justify-between items-center">
        <div>
          <h1 className="text-lg font-bold">rika-agent</h1>
          <span className="text-xs opacity-50">{messages.length} 条消息</span>
        </div>
        <div className="flex gap-2">
          <button className="text-sm opacity-70 hover:opacity-100" onClick={() => setShowSettings(true)}>
            ⚙ 设置
          </button>
          <button className="text-sm opacity-70 hover:opacity-100" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button
            className="text-sm opacity-70 hover:opacity-100"
            onClick={() => {
              setMessages([]);
              localStorage.removeItem('rika-messages');
              setError(null);
            }}
          >
            🗑 清空
          </button>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {error && (
          <div className="bg-error border border-error rounded-lg px-4 py-2 text-error text-sm">
            ⚠ {error}
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-lg px-4 py-2 ${m.role === 'user' ? 'bg-accent' : 'bg-surface'}`}>
              <div className="text-xs opacity-70 mb-1">{m.role === 'user' ? '你' : 'Agent'}</div>
              <div className="prose prose-invert max-w-none">{renderMarkdown(m.content)}</div>
              {m.toolCalls && m.toolCalls.length > 0 && (
                <div className="mt-2 text-xs space-y-1 bg-elevated rounded p-2">
                  {m.toolCalls.map((tc) => {
                    const result = m.toolResults?.find((r) => r.toolCallId === tc.id);
                    return (
                      <div key={tc.id} className="text-muted">
                        <span className={result ? 'text-success' : 'text-warning'}>
                          🔧 {tc.name}
                        </span>
                        {result && <span className="ml-1 text-success">✓</span>}
                        {!result && <span className="ml-1 text-warning">...</span>}
                        <div className="ml-4 text-muted truncate">{JSON.stringify(tc.input).slice(0, 80)}</div>
                        {result && <div className="ml-4 text-muted truncate">→ {String(result.output).slice(0, 100)}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="border-t border-default p-4">
        <div className="flex gap-2">
          <input
            className="flex-1 bg-surface rounded-lg px-4 py-2 outline-none focus:ring-2 ring-accent"
            placeholder={streaming ? '等待响应...' : '输入消息...'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            disabled={streaming}
          />
          <button
            className="bg-accent bg-accent-hover disabled:opacity-50 rounded-lg px-4 py-2"
            onClick={sendMessage}
            disabled={streaming || !input.trim()}
          >
            {streaming ? '...' : '发送'}
          </button>
        </div>
      </div>
    </div>
  );
}
