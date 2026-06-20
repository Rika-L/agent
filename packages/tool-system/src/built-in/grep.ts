import { z } from 'zod';
import { readFile, readdir, stat } from 'fs/promises';
import { join, relative } from 'path';
import type { Tool, ToolContext } from '@rika-agent/shared';

const GrepParams = z.object({
  pattern: z.string().describe('搜索的正则表达式'),
  path: z.string().optional().describe('搜索路径，默认当前目录'),
  include: z.string().optional().describe('文件 glob 过滤，如 *.ts'),
  maxResults: z.number().optional().default(50),
});

export function createGrepTool(): Tool {
  return {
    name: 'grep',
    description: '在文件中搜索文本内容，支持正则表达式',
    parameters: GrepParams,
    isReadOnly: true,
    isConcurrencySafe: true,

    async execute(input, _context: ToolContext) {
      const { pattern, path: searchPath = '.', maxResults } =
        GrepParams.parse(input);
      const regex = new RegExp(pattern, 'g');
      const results: string[] = [];

      async function searchDir(dir: string): Promise<void> {
        if (results.length >= maxResults) return;
        try {
          const entries = await readdir(dir, { withFileTypes: true });
          for (const entry of entries) {
            if (entry.name.startsWith('.') || entry.name === 'node_modules')
              continue;
            const fullPath = join(dir, entry.name);
            if (entry.isDirectory()) await searchDir(fullPath);
            else if (entry.isFile()) await searchFile(fullPath);
          }
        } catch {
          /* 跳过无权限目录 */
        }
      }

      async function searchFile(filePath: string): Promise<void> {
        if (results.length >= maxResults) return;
        try {
          const content = await readFile(filePath, 'utf-8');
          const lines = content.split('\n');
          for (const [i, line] of lines.entries()) {
            regex.lastIndex = 0;
            if (regex.test(line)) {
              const relPath = relative(searchPath, filePath);
              results.push(
                `${relPath}:${i + 1}: ${line.trim().slice(0, 200)}`,
              );
              if (results.length >= maxResults) break;
            }
          }
        } catch {
          /* 跳过不可读文件 */
        }
      }

      try {
        const rootStat = await stat(searchPath);
        if (rootStat.isDirectory()) await searchDir(searchPath);
        else await searchFile(searchPath);
        return results.length > 0
          ? results.join('\n')
          : `未找到匹配: ${pattern}`;
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : String(err);
        return `搜索失败: ${message}`;
      }
    },
  };
}
