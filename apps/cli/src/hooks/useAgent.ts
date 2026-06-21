/**
 * 连接到后端 Agent SSE 流的 Hook。
 *
 * 解析 SSE 事件流，将 delta / tool_use / tool_result / done 事件
 * 转换为前端可消费的 DisplayMessage 列表。
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import type { ToolCall, ToolResult, AgentEvent } from '@rika-agent/shared';
import { loadSettings, saveSettings } from '../lib/settings-store.js';

export interface DisplayMessage {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: ToolCall[];
  toolResults?: Array<{ toolCallId: string; result: ToolResult }>;
  timestamp: Date;
}

export interface AgentSettings {
  provider: string;
  model: string;
  apiKey?: string;
  reasoningDepth?: number;
}

export interface UseAgentReturn {
  messages: DisplayMessage[];
  sendMessage: (text: string, overrides?: AgentSettings) => Promise<void>;
  interrupt: () => void;
  connected: boolean;
  streaming: boolean;
  error: string | null;
  setError: (msg: string | null) => void;
  clearMessages: () => void;
  settings: AgentSettings;
  updateSettings: (s: Partial<AgentSettings>) => void;
}

/**
 * 解析 SSE 流，逐行读取 event/data 对并回调。
 */
async function parseSSEStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onEvent: (event: string, data: string) => void,
): Promise<void> {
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
      if (line.startsWith('event: ')) {
        currentEvent = line.slice(7).trim();
      } else if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (currentEvent) {
          onEvent(currentEvent, data);
          currentEvent = '';
        }
      }
    }
  }
}

let nextMessageId = 1;
function generateId(): string {
  return `msg_${nextMessageId++}_${Date.now()}`;
}

const DEFAULT_BASE_URL = 'http://localhost:3000';

export function useAgent(baseUrl = DEFAULT_BASE_URL): UseAgentReturn {
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [connected, setConnected] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AgentSettings>(() => loadSettings());
  const abortRef = useRef<AbortController | null>(null);

  const updateSettings = useCallback((partial: Partial<AgentSettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...partial };
      saveSettings(next);
      return next;
    });
  }, []);

  // 组件卸载时中断连接
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const sendMessage = useCallback(async (text: string, overrides?: AgentSettings) => {
    // 中断上一次尚未完成的请求
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;

    setError(null);
    setStreaming(true);

    const mergedSettings = overrides ?? settings;

    // 添加用户消息
    const userMsg: DisplayMessage = {
      id: generateId(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };

    // 创建初始 assistant 占位消息（内容由 delta 事件累积填充）
    const assistantId = generateId();
    const assistantMsg: DisplayMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      toolCalls: [],
      toolResults: [],
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg, assistantMsg]);

    try {
      const response = await fetch(`${baseUrl}/api/v1/agent/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, settings: mergedSettings }),
        signal,
      });

      if (!response.ok) {
        throw new Error(`服务器返回 HTTP ${response.status}`);
      }

      setConnected(true);

      const body = response.body;
      if (!body) {
        throw new Error('响应体为空，无法建立 SSE 连接');
      }

      const reader = body.getReader();

      await parseSSEStream(reader, (_eventType, dataStr) => {
        if (signal.aborted) return;

        let event: AgentEvent;
        try {
          event = JSON.parse(dataStr) as AgentEvent;
        } catch {
          setError(`解析 SSE 数据失败: ${dataStr}`);
          return;
        }

        switch (event.type) {
          case 'text_delta': {
            setMessages(prev =>
              prev.map(msg =>
                msg.id === assistantId
                  ? { ...msg, content: msg.content + event.content }
                  : msg,
              ),
            );
            break;
          }

          case 'tool_use': {
            setMessages(prev =>
              prev.map(msg =>
                msg.id === assistantId && msg.toolCalls
                  ? { ...msg, toolCalls: [...msg.toolCalls, event.toolCall] }
                  : msg,
              ),
            );
            break;
          }

          case 'tool_result': {
            setMessages(prev =>
              prev.map(msg =>
                msg.id === assistantId && msg.toolResults
                  ? {
                      ...msg,
                      toolResults: [
                        ...msg.toolResults,
                        { toolCallId: event.toolCallId, result: event.result },
                      ],
                    }
                  : msg,
              ),
            );
            break;
          }

          case 'error': {
            setError(event.message);
            break;
          }

          case 'done': {
            setStreaming(false);
            break;
          }
        }
      });
      setStreaming(false); // SSE 流结束（无论是否收到 done 事件）
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // 用户主动中断，不视为错误
        setStreaming(false);
        return;
      }
      const message = err instanceof Error ? err.message : '未知连接错误';
      setError(message);
      setConnected(false);
      setStreaming(false);
    }
  }, [baseUrl, settings]);

  const interrupt = useCallback(() => {
    abortRef.current?.abort();
    setStreaming(false);
  }, []);

  return {
    messages,
    sendMessage,
    interrupt,
    connected,
    streaming,
    error,
    setError: (msg) => setError(msg),
    clearMessages: () => setMessages([]),
    settings,
    updateSettings,
  };
}
