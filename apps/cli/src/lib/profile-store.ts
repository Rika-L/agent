import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { AgentSettings } from '../hooks/useAgent.js';

const PROFILES_DIR = join(homedir(), '.config', 'rika-agent', 'profiles');

function pathFor(name: string): string {
  return join(PROFILES_DIR, `${name}.json`);
}

export function listProfiles(): string[] {
  try {
    if (!existsSync(PROFILES_DIR)) return [];
    const files = readdirSync(PROFILES_DIR);
    return files.filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
  } catch {
    return [];
  }
}

export function saveProfile(name: string, settings: AgentSettings): void {
  mkdirSync(PROFILES_DIR, { recursive: true });
  writeFileSync(pathFor(name), `${JSON.stringify(settings, null, 2)}\n`);
}

export function loadProfile(name: string): AgentSettings | null {
  try {
    const p = pathFor(name);
    if (!existsSync(p)) return null;
    return JSON.parse(readFileSync(p, 'utf-8')) as AgentSettings;
  } catch {
    return null;
  }
}

export function deleteProfile(name: string): void {
  try {
    unlinkSync(pathFor(name));
  } catch {
    // ignore if file doesn't exist
  }
}
