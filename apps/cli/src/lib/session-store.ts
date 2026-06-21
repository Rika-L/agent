import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Session } from '@rika-agent/shared';

const SESSIONS_DIR = join(homedir(), '.config', 'rika-agent');
const SESSIONS_PATH = join(SESSIONS_DIR, 'sessions.json');

interface StoredSession {
  id: string;
  title: string;
  messageCount: number;
  tokenUsage: { input: number; output: number };
  createdAt: string;
  /** 第一条消息的前 80 字符预览 */
  preview?: string;
}

export function loadSessions(): Session[] {
  // 测试环境下不读写磁盘，保证测试隔离
  if (process.env.VITEST) return [];

  try {
    if (existsSync(SESSIONS_PATH)) {
      const raw = readFileSync(SESSIONS_PATH, 'utf-8');
      const stored = JSON.parse(raw) as StoredSession[];
      return stored.map((s) => ({
        ...s,
        createdAt: new Date(s.createdAt),
      }));
    }
  } catch {
    // 文件损坏时静默返回空列表
  }
  return [];
}

export function saveSessions(sessions: Session[]): void {
  // 测试环境下不读写磁盘，保证测试隔离
  if (process.env.VITEST) return;

  try {
    mkdirSync(SESSIONS_DIR, { recursive: true });
    const stored: StoredSession[] = sessions.map((s) => ({
      ...s,
      createdAt: s.createdAt.toISOString(),
    }));
    writeFileSync(SESSIONS_PATH, `${JSON.stringify(stored, null, 2)}\n`);
  } catch {
    // 写入失败时静默忽略
  }
}
