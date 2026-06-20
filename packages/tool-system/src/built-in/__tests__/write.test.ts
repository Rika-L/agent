import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ToolContext } from '@rika-agent/shared';
import { createWriteTool } from '../write.js';

const mockContext: ToolContext = {
  sessionId: 'test-session',
  workingDirectory: '/tmp',
  env: {},
  signal: new AbortController().signal,
};

vi.mock('fs/promises', () => ({
  writeFile: vi.fn(),
  mkdir: vi.fn(),
}));

describe('write tool', () => {
  let tool: ReturnType<typeof createWriteTool>;

  beforeEach(() => {
    vi.clearAllMocks();
    tool = createWriteTool();
  });

  describe('metadata', () => {
    it('should have correct name and description', () => {
      expect(tool.name).toBe('write');
      expect(tool.description).toBe('写入文件内容，自动创建父目录');
    });

    it('should not be read-only', () => {
      expect(tool.isReadOnly).toBe(false);
    });

    it('should not be concurrency-safe', () => {
      expect(tool.isConcurrencySafe).toBe(false);
    });
  });

  describe('input validation', () => {
    it('should accept valid input', () => {
      const result = tool.parameters.safeParse({
        path: '/tmp/file.txt',
        content: 'hello world',
      });
      expect(result.success).toBe(true);
    });

    it('should reject input without path', () => {
      const result = tool.parameters.safeParse({ content: 'hello' });
      expect(result.success).toBe(false);
    });

    it('should reject input without content', () => {
      const result = tool.parameters.safeParse({ path: '/tmp/file.txt' });
      expect(result.success).toBe(false);
    });
  });

  describe('execute', () => {
    async function getMockFs() {
      const mod = await import('fs/promises');
      return {
        writeFile: vi.mocked(mod.writeFile),
        mkdir: vi.mocked(mod.mkdir),
      };
    }

    it('should create parent directory and write file', async () => {
      const { mkdir, writeFile } = await getMockFs();
      mkdir.mockResolvedValue(undefined);
      writeFile.mockResolvedValue(undefined);

      const result = await tool.execute(
        { path: '/tmp/nested/dir/file.txt', content: 'content' },
        mockContext,
      );

      expect(mkdir).toHaveBeenCalledWith('/tmp/nested/dir', {
        recursive: true,
      });
      expect(writeFile).toHaveBeenCalledWith(
        '/tmp/nested/dir/file.txt',
        'content',
        'utf-8',
      );
      expect(result).toBe('已写入 /tmp/nested/dir/file.txt (7 字符)');
    });

    it('should return error message on mkdir failure', async () => {
      const { mkdir, writeFile } = await getMockFs();
      mkdir.mockRejectedValue(new Error('permission denied'));

      const result = await tool.execute(
        { path: '/root/file.txt', content: 'data' },
        mockContext,
      );
      expect(result).toBe('写入失败: permission denied');
      expect(writeFile).not.toHaveBeenCalled();
    });

    it('should return error message on writeFile failure', async () => {
      const { mkdir, writeFile } = await getMockFs();
      mkdir.mockResolvedValue(undefined);
      writeFile.mockRejectedValue(new Error('disk full'));

      const result = await tool.execute(
        { path: '/tmp/file.txt', content: 'data' },
        mockContext,
      );
      expect(result).toBe('写入失败: disk full');
    });
  });
});
