import { z } from 'zod';
import { writeFile, mkdir } from 'fs/promises';
import { dirname } from 'path';
import type { Tool, ToolContext } from '@rika-agent/shared';

const WriteParams = z.object({
  path: z.string().describe('文件路径'),
  content: z.string().describe('文件内容'),
});

export function createWriteTool(): Tool {
  return {
    name: 'write',
    description: '写入文件内容，自动创建父目录',
    parameters: WriteParams,
    isReadOnly: false,
    isConcurrencySafe: false,

    async execute(input, _context: ToolContext) {
      const { path, content } = WriteParams.parse(input);
      try {
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, content, 'utf-8');
        return `已写入 ${path} (${content.length} 字符)`;
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : String(err);
        return `写入失败: ${message}`;
      }
    },
  };
}
