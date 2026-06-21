import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { AgentSettings } from '../hooks/useAgent.js';

const SETTINGS_DIR = join(homedir(), '.config', 'rika-agent');
const SETTINGS_PATH = join(SETTINGS_DIR, 'settings.json');

const DEFAULTS: AgentSettings = {
  provider: 'deepseek',
  model: 'deepseek-v4-flash',
  apiKey: '',
  reasoningDepth: 0,
};

export function loadSettings(): AgentSettings {
  try {
    if (existsSync(SETTINGS_PATH)) {
      const raw = readFileSync(SETTINGS_PATH, 'utf-8');
      const saved = JSON.parse(raw) as Partial<AgentSettings>;
      return { ...DEFAULTS, ...saved };
    }
  } catch {
    // 文件损坏时静默使用默认值
  }
  return { ...DEFAULTS };
}

export function saveSettings(settings: Partial<AgentSettings>): void {
  try {
    mkdirSync(SETTINGS_DIR, { recursive: true });
    const existing = loadSettings();
    const merged = { ...existing, ...settings };
    writeFileSync(SETTINGS_PATH, `${JSON.stringify(merged, null, 2)}\n`);
  } catch {
    // 写入失败时静默忽略
  }
}
