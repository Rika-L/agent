import { z } from 'zod';
import { glob } from 'fs/promises';
import type { Tool, ToolContext } from '@rika-agent/shared';

const GlobParams = z.object({
  pattern: z.string().describe('glob 匹配模式，如 **/*.ts'),
  path: z.string().optional().describe('搜索起始目录，默认当前目录'),
  maxResults: z.number().optional().default(100).describe('最大返回文件数'),
});

export function createGlobTool(): Tool {
  return {
    name: 'glob',
    description: '使用 glob 模式搜索文件',
    parameters: GlobParams,
    isReadOnly: true,
    isConcurrencySafe: true,

    async execute(input, _context: ToolContext) {
      const { pattern, path: searchPath, maxResults } = GlobParams.parse(input);
      try {
        const results: string[] = [];
        for await (const entry of glob(pattern, { cwd: searchPath })) {
          results.push(entry);
          if (results.length >= maxResults) break;
        }
        return results.length > 0
          ? results.join('\n')
          : `未匹配到文件: ${pattern}`;
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : String(err);
        return `搜索失败: ${message}`;
      }
    },
  };
}
