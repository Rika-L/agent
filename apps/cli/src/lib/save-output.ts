import { writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const OUTPUT_DIR = join(homedir(), '.config', 'rika-agent', 'outputs');

export function saveLargeOutput(content: string, toolName: string): string {
  const filename = `${toolName}_${Date.now()}.txt`;
  const filepath = join(OUTPUT_DIR, filename);
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(filepath, content, 'utf-8');
  return filepath;
}

export function isLargeOutput(content: string): boolean {
  return content.length > 1000;
}
