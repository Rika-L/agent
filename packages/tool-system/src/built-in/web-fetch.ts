import { z } from 'zod';
import type { Tool, ToolContext } from '@rika-agent/shared';

const WebFetchParams = z.object({
  url: z.string().url().describe('要获取的 URL'),
  format: z.enum(['text', 'html', 'markdown']).optional().default('text'),
});

export function createWebFetchTool(): Tool {
  return {
    name: 'web_fetch',
    description: '获取 URL 内容并返回文本',
    parameters: WebFetchParams,
    isReadOnly: true,
    isConcurrencySafe: true,

    async execute(input, _context: ToolContext) {
      const { url } = WebFetchParams.parse(input);
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(15000),
          headers: { 'User-Agent': 'rika-agent/1.0' },
        });
        if (!response.ok)
          return `HTTP ${response.status}: ${response.statusText}`;
        const text = await response.text();
        const MAX_OUTPUT_LENGTH = 10000;
        return (
          text.slice(0, MAX_OUTPUT_LENGTH) +
          (text.length > MAX_OUTPUT_LENGTH ? `\n... (输出截断, 共 ${text.length} 字符)` : '')
        );
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'TimeoutError')
          return `请求超时: ${url}`;
        const message =
          err instanceof Error ? err.message : String(err);
        return `请求失败: ${message}`;
      }
    },
  };
}
