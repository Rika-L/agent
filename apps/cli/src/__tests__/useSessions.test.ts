import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSessions } from '../hooks/useSessions.js';
import type { UseSessionsReturn } from '../hooks/useSessions.js';

/** renderHook 的辅助类型，便于在 act 块内安全访问返回值 */
type HookResult = { current: UseSessionsReturn };

describe('useSessions', () => {
  /** 每个测试前创建全新的 hook 实例 */
  let result: HookResult;

  beforeEach(() => {
    result = renderHook(() => useSessions()).result;
  });

  describe('初始状态', () => {
    it('默认有一个会话', () => {
      expect(result.current.sessions).toHaveLength(1);
    });

    it('当前会话为第一个会话', () => {
      const session = result.current.sessions[0]!;
      expect(result.current.currentSessionId).toBe(session.id);
      expect(result.current.currentSession).toBe(session);
    });

    it('会话具有默认值', () => {
      const session = result.current.sessions[0]!;
      expect(session.title).toBe('对话 1');
      expect(session.messageCount).toBe(0);
      expect(session.tokenUsage).toEqual({ input: 0, output: 0 });
    });
  });

  describe('createSession', () => {
    it('创建新会话并自动切换到新会话', () => {
      const beforeCount = result.current.sessions.length;

      act(() => {
        result.current.createSession();
      });

      expect(result.current.sessions).toHaveLength(beforeCount + 1);
      const newSession = result.current.sessions[beforeCount]!;
      expect(newSession.title).toBe(`对话 ${beforeCount + 1}`);
      expect(result.current.currentSessionId).toBe(newSession.id);
    });

    it('多次创建时标题编号递增', () => {
      act(() => {
        result.current.createSession();
      });
      act(() => {
        result.current.createSession();
      });

      const titles = result.current.sessions.map((s) => s.title);
      expect(titles).toEqual(['对话 1', '对话 2', '对话 3']);
    });

    it('新会话的消息数和 token 为 0', () => {
      act(() => {
        result.current.createSession();
      });

      const newSession = result.current.sessions[1]!;
      expect(newSession.messageCount).toBe(0);
      expect(newSession.tokenUsage).toEqual({ input: 0, output: 0 });
    });
  });

  describe('switchSession', () => {
    it('切换到指定会话', () => {
      act(() => {
        result.current.createSession();
      });
      const firstId = result.current.sessions[0]!.id;

      act(() => {
        result.current.switchSession(firstId);
      });

      expect(result.current.currentSessionId).toBe(firstId);
    });

    it('切换到不存在的 ID 时不操作', () => {
      const originalId = result.current.currentSessionId;

      act(() => {
        result.current.switchSession('nonexistent');
      });

      expect(result.current.currentSessionId).toBe(originalId);
    });
  });

  describe('deleteSession', () => {
    it('删除非当前会话，当前会话不变', () => {
      act(() => {
        result.current.createSession();
      });
      act(() => {
        result.current.createSession();
      });
      const firstId = result.current.sessions[0]!.id;

      // 切换到第三个会话，然后删除第一个
      act(() => {
        result.current.switchSession(result.current.sessions[2]!.id);
      });
      const currentBeforeDelete = result.current.currentSessionId;

      act(() => {
        result.current.deleteSession(firstId);
      });

      expect(result.current.sessions).toHaveLength(2);
      expect(result.current.currentSessionId).toBe(currentBeforeDelete);
    });

    it('删除当前会话时自动切换到第一个可用会话', () => {
      act(() => {
        result.current.createSession();
      });
      const firstId = result.current.sessions[0]!.id;
      const secondId = result.current.sessions[1]!.id;

      // 当前是第二个（创建后自动切换到的）
      expect(result.current.currentSessionId).toBe(secondId);

      act(() => {
        result.current.deleteSession(secondId);
      });

      expect(result.current.sessions).toHaveLength(1);
      expect(result.current.currentSessionId).toBe(firstId);
    });

    it('删除最后一个会话时重置为新会话', () => {
      const originalSession = result.current.sessions[0]!;

      act(() => {
        result.current.deleteSession(originalSession.id);
      });

      expect(result.current.sessions).toHaveLength(1);
      expect(result.current.sessions[0]!.id).not.toBe(originalSession.id);
      expect(result.current.sessions[0]!.title).toBe('对话 1');
      expect(result.current.sessions[0]!.messageCount).toBe(0);
    });

    it('删除不存在的 ID 无影响', () => {
      const originalSessions = result.current.sessions;

      act(() => {
        result.current.deleteSession('nonexistent');
      });

      expect(result.current.sessions).toEqual(originalSessions);
    });
  });

  describe('renameSession', () => {
    it('重命名指定会话的标题', () => {
      const session = result.current.sessions[0]!;

      act(() => {
        result.current.renameSession(session.id, '新标题');
      });

      expect(result.current.sessions[0]!.title).toBe('新标题');
    });

    it('重命名不影响其他会话', () => {
      act(() => {
        result.current.createSession();
      });
      const firstId = result.current.sessions[0]!.id;

      act(() => {
        result.current.renameSession(firstId, '修改后');
      });

      expect(result.current.sessions[0]!.title).toBe('修改后');
      expect(result.current.sessions[1]!.title).toBe('对话 2');
    });
  });

  describe('updateSessionTokens', () => {
    it('覆盖（而非累加）指定会话的 token 用量', () => {
      const session = result.current.sessions[0]!;
      expect(session.tokenUsage).toEqual({ input: 0, output: 0 });

      act(() => {
        result.current.updateSessionTokens(session.id, { input: 100, output: 50 });
      });

      expect(result.current.sessions[0]!.tokenUsage).toEqual({ input: 100, output: 50 });

      // 第二次调用应覆盖而非累加
      act(() => {
        result.current.updateSessionTokens(session.id, { input: 30, output: 20 });
      });

      expect(result.current.sessions[0]!.tokenUsage).toEqual({ input: 30, output: 20 });
    });

    it('只更新目标会话的 token', () => {
      act(() => {
        result.current.createSession();
      });
      const firstId = result.current.sessions[0]!.id;
      const secondId = result.current.sessions[1]!.id;

      act(() => {
        result.current.updateSessionTokens(firstId, { input: 999, output: 888 });
      });

      expect(result.current.sessions[0]!.tokenUsage).toEqual({ input: 999, output: 888 });
      expect(result.current.sessions[1]!.tokenUsage).toEqual({ input: 0, output: 0 });
    });
  });

  describe('incrementMessageCount', () => {
    it('递增指定会话的消息计数', () => {
      const session = result.current.sessions[0]!;

      act(() => {
        result.current.incrementMessageCount(session.id);
      });
      expect(result.current.sessions[0]!.messageCount).toBe(1);

      act(() => {
        result.current.incrementMessageCount(session.id);
      });
      expect(result.current.sessions[0]!.messageCount).toBe(2);
    });

    it('只递增目标会话的计数', () => {
      act(() => {
        result.current.createSession();
      });
      const firstId = result.current.sessions[0]!.id;

      act(() => {
        result.current.incrementMessageCount(firstId);
      });

      expect(result.current.sessions[0]!.messageCount).toBe(1);
      expect(result.current.sessions[1]!.messageCount).toBe(0);
    });
  });

  describe('currentSession getter', () => {
    it('返回当前会话对象', () => {
      const session = result.current.sessions[0]!;
      expect(result.current.currentSession).toBe(session);
    });

    it('切换后正确更新', () => {
      act(() => {
        result.current.createSession();
      });
      const secondSession = result.current.sessions[1]!;

      act(() => {
        result.current.switchSession(secondSession.id);
      });

      expect(result.current.currentSession!.id).toBe(secondSession.id);
    });
  });
});
