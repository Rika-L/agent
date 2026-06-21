/**
 * 连接到后端 Agent SSE 流的 Hook。
 *
 * 解析 SSE 事件流，将 delta / tool_use / tool_result / done 事件
 * 转换为前端可消费的 DisplayMessage 列表。
 */

import type { AgentEvent, Session, ToolCall, ToolResult } from '@rika-agent/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { estimateCost, formatCost } from '../lib/cost-calc.js';
import { loadSessionMessages, saveSessionMessages } from '../lib/session-messages.js';
import { loadSettings, saveSettings } from '../lib/settings-store.js';
import { parseSSEStream } from '../lib/sse-parser.js';
import { useSessions } from './useSessions.js';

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
  loadMessages: (sessionId: string) => DisplayMessage[];
  saveMessages: (sessionId: string) => void;
  restoreMessages: (msgs: DisplayMessage[]) => void;
  settings: AgentSettings;
  updateSettings: (s: Partial<AgentSettings>) => void;
  sessions: Session[];
  currentSessionId: string;
  currentSession: Session | undefined;
  createSession: () => void;
  switchSession: (id: string) => void;
  deleteSession: (id: string) => void;
  renameSession: (id: string, title: string) => void;
  tokenUsage: { input: number; output: number };
  cost: number;
  costText: string;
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
  const [tokenUsage, setTokenUsage] = useState<{ input: number; output: number }>({ input: 0, output: 0 });
  const [cost, setCost] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const {
    sessions,
    currentSessionId,
    currentSession,
    createSession: sessionCreate,
    switchSession,
    deleteSession,
    renameSession,
    updateSessionTokens,
    updateSessionMessageCount,
    setSessionPreview,
  } = useSessions();

  const updateSettings = useCallback((partial: Partial<AgentSettings>) => {
    setSettings((prev) => {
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

  // 同步消息数到当前会话
  useEffect(() => {
    updateSessionMessageCount(currentSessionId, messages.length);
  }, [messages.length, currentSessionId, updateSessionMessageCount]);

  // 挂载时加载当前会话的消息
  useEffect(() => {
    const saved = loadSessionMessages(currentSessionId);
    if (saved.length > 0) {
      setMessages(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 消息变更时自动持久化到当前会话
  useEffect(() => {
    if (messages.length > 0) {
      saveSessionMessages(currentSessionId, messages);
    }
  }, [messages, currentSessionId]);

  const sendMessage = useCallback(
    async (text: string, overrides?: AgentSettings) => {
      // 中断上一次尚未完成的请求
      abortRef.current?.abort();
      abortRef.current = new AbortController();
      const signal = abortRef.current.signal;

      setError(null);
      setStreaming(true);

      const mergedSettings = overrides ?? settings;

      // 第一条消息时存储预览
      if (messages.length === 0) {
        setSessionPreview(currentSessionId, text);
      }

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

      setMessages((prev) => [...prev, userMsg, assistantMsg]);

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
              setMessages((prev) =>
                prev.map((msg) => (msg.id === assistantId ? { ...msg, content: msg.content + event.content } : msg)),
              );
              break;
            }

            case 'tool_use': {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantId && msg.toolCalls
                    ? { ...msg, toolCalls: [...msg.toolCalls, event.toolCall] }
                    : msg,
                ),
              );
              break;
            }

            case 'tool_result': {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantId && msg.toolResults
                    ? {
                        ...msg,
                        toolResults: [...msg.toolResults, { toolCallId: event.toolCallId, result: event.result }],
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
              if (event.usage) {
                const usage = { input: event.usage.inputTokens, output: event.usage.outputTokens };
                setTokenUsage(usage);
                updateSessionTokens(currentSessionId, usage);
                const c = estimateCost(settings.model, event.usage.inputTokens, event.usage.outputTokens);
                setCost((prev) => prev + c);
              }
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
    },
    [baseUrl, settings],
  );

  const interrupt = useCallback(() => {
    abortRef.current?.abort();
    setStreaming(false);
  }, []);

  // 手工加载指定会话的消息
  const loadMessages = useCallback((sessionId: string) => {
    const saved = loadSessionMessages(sessionId);
    if (saved.length > 0) setMessages(saved);
    return saved;
  }, []);

  // 手工保存当前消息到指定会话
  const saveMessagesFn = useCallback(
    (sessionId: string) => {
      if (messages.length > 0) {
        saveSessionMessages(sessionId, messages);
      }
    },
    [messages],
  );

  const restoreMessages = useCallback((msgs: DisplayMessage[]) => {
    setMessages(msgs);
  }, []);

  // 切换会话：先保存当前消息，再加载目标会话消息
  const handleSwitchSession = useCallback(
    (id: string) => {
      if (currentSessionId && messages.length > 0) {
        saveSessionMessages(currentSessionId, messages);
      }
      switchSession(id);
      const saved = loadSessionMessages(id);
      if (saved.length > 0) {
        setMessages(saved);
      } else {
        setMessages([]);
      }
      setTokenUsage({ input: 0, output: 0 });
      setCost(0);
    },
    [currentSessionId, messages, switchSession],
  );

  // 创建会话：先保存当前会话消息
  const handleCreateSession = useCallback(() => {
    if (currentSessionId && messages.length > 0) {
      saveSessionMessages(currentSessionId, messages);
    }
    sessionCreate();
    setMessages([]);
    setTokenUsage({ input: 0, output: 0 });
    setCost(0);
  }, [currentSessionId, messages, sessionCreate]);

  return {
    messages,
    sendMessage,
    interrupt,
    connected,
    streaming,
    error,
    setError: (msg) => setError(msg),
    clearMessages: () => {
      if (currentSessionId && messages.length > 0) {
        saveSessionMessages(currentSessionId, []);
      }
      setMessages([]);
      setTokenUsage({ input: 0, output: 0 });
      setCost(0);
    },
    loadMessages,
    saveMessages: saveMessagesFn,
    restoreMessages,
    settings,
    updateSettings,
    sessions,
    currentSessionId,
    currentSession,
    createSession: handleCreateSession,
    switchSession: handleSwitchSession,
    deleteSession,
    renameSession,
    tokenUsage,
    cost,
    costText: formatCost(cost),
  };
}
