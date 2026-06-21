import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { DisplayMessage } from '../hooks/useAgent.js';

const DIR = join(homedir(), '.config', 'rika-agent', 'sessions');

function pathFor(id: string): string {
  return join(DIR, `${id}.json`);
}

export function loadSessionMessages(id: string): DisplayMessage[] {
  try {
    const p = pathFor(id);
    if (existsSync(p)) {
      const raw = readFileSync(p, 'utf-8');
      const msgs = JSON.parse(raw) as DisplayMessage[];
      return msgs.map((m) => ({ ...m, timestamp: new Date(m.timestamp) }));
    }
  } catch {
    // 忽略读取错误
  }
  return [];
}

export function saveSessionMessages(id: string, messages: DisplayMessage[]): void {
  try {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(pathFor(id), `${JSON.stringify(messages, null, 2)}\n`);
  } catch {
    // 忽略写入错误
  }
}
