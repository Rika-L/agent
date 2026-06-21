import { useState, useCallback } from 'react';
import type { Session } from '@rika-agent/shared';

export interface UseSessionsReturn {
  sessions: Session[];
  currentSessionId: string;
  currentSession: Session | undefined;
  createSession: () => string;
  switchSession: (id: string) => void;
  deleteSession: (id: string) => void;
  renameSession: (id: string, title: string) => void;
  updateSessionTokens: (id: string, usage: { input: number; output: number }) => void;
  incrementMessageCount: (id: string) => void;
  updateSessionMessageCount: (id: string, count: number) => void;
}

/**
 * useSessions — 多会话管理 Hook
 *
 * 管理会话列表、当前会话切换、CRUD 操作。
 * 所有方法都用 useCallback 包装，引用稳定。
 */
export function useSessions(): UseSessionsReturn {
  const [sessions, setSessions] = useState<Session[]>(() => [
    {
      id: 'session_1',
      title: '对话 1',
      messageCount: 0,
      tokenUsage: { input: 0, output: 0 },
      createdAt: new Date(),
    },
  ]);
  const [currentSessionId, setCurrentSessionId] = useState('session_1');

  /** 创建新会话，标题编号基于当前数量自动递增，创建后切换到新会话 */
  const createSession = useCallback(() => {
    const id = `session_${Date.now()}`;
    setSessions(prev => {
      const newSession: Session = {
        id,
        title: `对话 ${prev.length + 1}`,
        messageCount: 0,
        tokenUsage: { input: 0, output: 0 },
        createdAt: new Date(),
      };
      return [...prev, newSession];
    });
    setCurrentSessionId(id);
    return id;
  }, []);

  /** 切换到指定会话。ID 不存在则不操作 */
  const switchSession = useCallback((id: string) => {
    setSessions(prev => {
      if (prev.some(s => s.id === id)) {
        setCurrentSessionId(id);
      }
      return prev;
    });
  }, []);

  /**
   * 删除会话。
   * - 若删除的是当前会话，自动切换到第一个可用会话
   * - 若只剩最后一个会话，重置为新会话（列表永不空）
   */
  const deleteSession = useCallback((id: string) => {
    const isDeletingCurrent = id === currentSessionId;
    setSessions(prev => {
      // ID 不存在则不操作
      if (!prev.some(s => s.id === id)) {
        return prev;
      }
      if (prev.length <= 1) {
        // 最后一个会话不可删除 — 重置为初始会话
        const resetSession: Session = {
          id: `session_${Date.now()}`,
          title: '对话 1',
          messageCount: 0,
          tokenUsage: { input: 0, output: 0 },
          createdAt: new Date(),
        };
        setCurrentSessionId(resetSession.id);
        return [resetSession];
      }
      const filtered = prev.filter(s => s.id !== id);
      if (isDeletingCurrent) {
        setCurrentSessionId(filtered[0]!.id);
      }
      return filtered;
    });
  }, [currentSessionId]);

  /** 重命名会话标题 */
  const renameSession = useCallback((id: string, title: string) => {
    setSessions(prev =>
      prev.map(s => (s.id === id ? { ...s, title } : s)),
    );
  }, []);

  /** 设置会话 token 用量（后端提供累计值，直接覆盖而非累加） */
  const updateSessionTokens = useCallback((
    id: string,
    usage: { input: number; output: number },
  ) => {
    setSessions(prev =>
      prev.map(s => (s.id === id ? { ...s, tokenUsage: usage } : s)),
    );
  }, []);

  /** 递增会话消息计数 */
  const incrementMessageCount = useCallback((id: string) => {
    setSessions(prev =>
      prev.map(s =>
        s.id === id ? { ...s, messageCount: s.messageCount + 1 } : s,
      ),
    );
  }, []);

  /** 直接设置会话消息数（用于同步 messages.length） */
  const updateSessionMessageCount = useCallback((id: string, count: number) => {
    setSessions(prev =>
      prev.map(s => (s.id === id ? { ...s, messageCount: count } : s)),
    );
  }, []);

  return {
    sessions,
    currentSessionId,
    get currentSession() {
      return sessions.find(s => s.id === currentSessionId);
    },
    createSession,
    switchSession,
    deleteSession,
    renameSession,
    updateSessionTokens,
    incrementMessageCount,
    updateSessionMessageCount,
  };
}
