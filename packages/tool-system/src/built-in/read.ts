import { z } from 'zod';
import { readFile } from 'fs/promises';
import type { Tool, ToolContext } from '@rika-agent/shared';

const ReadParams = z.object({
  path: z.string().describe('文件路径'),
  encoding: z.enum(['utf-8', 'base64']).optional().default('utf-8'),
  offset: z.number().optional().describe('起始行号 (0-indexed)'),
  limit: z.number().optional().describe('最大行数'),
});

export function createReadTool(): Tool {
  return {
    name: 'read',
    description: '读取文件内容，支持文本和 base64 编码',
    parameters: ReadParams,
    isReadOnly: true,
    isConcurrencySafe: true,

    async execute(input, _context: ToolContext) {
      const { path, encoding, offset, limit } = ReadParams.parse(input);
      try {
        const buffer = await readFile(path);
        let content =
          encoding === 'base64'
            ? buffer.toString('base64')
            : buffer.toString('utf-8');

        if (offset !== undefined || limit !== undefined) {
          const lines = content.split('\n');
          const start = offset ?? 0;
          const end = limit !== undefined ? start + limit : undefined;
          content = lines.slice(start, end).join('\n');
        }

        return content;
      } catch (err: unknown) {
        if (err instanceof Error) {
          const nodeErr = err as NodeJS.ErrnoException;
          if (nodeErr.code === 'ENOENT') return `文件不存在: ${path}`;
          if (nodeErr.code === 'EACCES') return `无权限读取: ${path}`;
          return `读取失败: ${nodeErr.message}`;
        }
        return `读取失败: ${String(err)}`;
      }
    },
  };
}
