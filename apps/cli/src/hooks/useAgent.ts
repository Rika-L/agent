/**
 * 连接到后端 agent 服务的 Hook。
 *
 * 管理 SSE 流连接、消息分发和连接状态。
 */

import { useState, useCallback, useRef } from 'react';

export interface AgentConnection {
  sendMessage: (text: string) => Promise<void>;
  interrupt: () => void;
  connected: boolean;
}

export function useAgent(baseUrl = 'http://localhost:3000'): AgentConnection {
  const [connected, setConnected] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(async (text: string) => {
    abortRef.current = new AbortController();
    try {
      const response = await fetch(`${baseUrl}/api/v1/agent/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
        signal: abortRef.current.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setConnected(true);
      // TODO: 在第二阶段处理 SSE 流
      const reader = response.body?.getReader();
      if (reader) {
        while (true) {
          const { done } = await reader.read();
          if (done) break;
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.error('Connection error:', err);
      setConnected(false);
    }
  }, [baseUrl]);

  const interrupt = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { sendMessage, interrupt, connected };
}
