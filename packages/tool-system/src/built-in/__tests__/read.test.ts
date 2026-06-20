import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ToolContext } from '@rika-agent/shared';
import { createReadTool } from '../read.js';

const mockContext: ToolContext = {
  sessionId: 'test-session',
  workingDirectory: '/tmp',
  env: {},
  signal: new AbortController().signal,
};

vi.mock('fs/promises', () => ({
  readFile: vi.fn(),
}));

describe('read tool', () => {
  let tool: ReturnType<typeof createReadTool>;

  beforeEach(() => {
    vi.clearAllMocks();
    tool = createReadTool();
  });

  describe('metadata', () => {
    it('should have correct name and description', () => {
      expect(tool.name).toBe('read');
      expect(tool.description).toBe('读取文件内容，支持文本和 base64 编码');
    });

    it('should be read-only', () => {
      expect(tool.isReadOnly).toBe(true);
    });

    it('should be concurrency-safe', () => {
      expect(tool.isConcurrencySafe).toBe(true);
    });
  });

  describe('input validation', () => {
    it('should accept valid input with just path', () => {
      const result = tool.parameters.safeParse({ path: '/tmp/file.txt' });
      expect(result.success).toBe(true);
    });

    it('should accept input with all fields', () => {
      const result = tool.parameters.safeParse({
        path: '/tmp/file.txt',
        encoding: 'base64',
        offset: 10,
        limit: 20,
      });
      expect(result.success).toBe(true);
    });

    it('should default encoding to utf-8', () => {
      const result = tool.parameters.parse({ path: '/tmp/file.txt' }) as {
        encoding: string;
      };
      expect(result.encoding).toBe('utf-8');
    });

    it('should reject invalid encoding', () => {
      const result = tool.parameters.safeParse({
        path: '/tmp/file.txt',
        encoding: 'binary',
      });
      expect(result.success).toBe(false);
    });

    it('should reject missing path', () => {
      const result = tool.parameters.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  describe('execute', () => {
    async function getMockReadFile() {
      const { readFile } = await import('fs/promises');
      return vi.mocked(readFile);
    }

    it('should return file content as text', async () => {
      const mockReadFile = await getMockReadFile();
      mockReadFile.mockResolvedValue(Buffer.from('line1\nline2\nline3\n'));

      const result = await tool.execute({ path: '/tmp/file.txt' }, mockContext);
      expect(result).toBe('line1\nline2\nline3\n');
    });

    it('should return base64 encoded content', async () => {
      const mockReadFile = await getMockReadFile();
      mockReadFile.mockResolvedValue(Buffer.from('hello'));

      const result = await tool.execute(
        { path: '/tmp/file.txt', encoding: 'base64' },
        mockContext,
      );
      expect(result).toBe(Buffer.from('hello').toString('base64'));
    });

    it('should respect offset parameter when reading text', async () => {
      const mockReadFile = await getMockReadFile();
      mockReadFile.mockResolvedValue(Buffer.from('a\nb\nc\nd\ne\n'));

      const result = await tool.execute(
        { path: '/tmp/file.txt', offset: 2 },
        mockContext,
      );
      expect(result).toBe('c\nd\ne\n');
    });

    it('should respect limit parameter when reading text', async () => {
      const mockReadFile = await getMockReadFile();
      mockReadFile.mockResolvedValue(Buffer.from('a\nb\nc\nd\ne\n'));

      const result = await tool.execute(
        { path: '/tmp/file.txt', limit: 3 },
        mockContext,
      );
      expect(result).toBe('a\nb\nc');
    });

    it('should respect both offset and limit', async () => {
      const mockReadFile = await getMockReadFile();
      mockReadFile.mockResolvedValue(Buffer.from('a\nb\nc\nd\ne\n'));

      const result = await tool.execute(
        { path: '/tmp/file.txt', offset: 1, limit: 2 },
        mockContext,
      );
      expect(result).toBe('b\nc');
    });

    it('should return file not found error', async () => {
      const mockReadFile = await getMockReadFile();
      const err = Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
      mockReadFile.mockRejectedValue(err);

      const result = await tool.execute(
        { path: '/tmp/missing.txt' },
        mockContext,
      );
      expect(result).toBe('文件不存在: /tmp/missing.txt');
    });

    it('should return permission error', async () => {
      const mockReadFile = await getMockReadFile();
      const err = Object.assign(new Error('EACCES'), { code: 'EACCES' });
      mockReadFile.mockRejectedValue(err);

      const result = await tool.execute({ path: '/etc/shadow' }, mockContext);
      expect(result).toBe('无权限读取: /etc/shadow');
    });

    it('should return generic error for unknown errors', async () => {
      const mockReadFile = await getMockReadFile();
      mockReadFile.mockRejectedValue(new Error('disk failure'));

      const result = await tool.execute({ path: '/tmp/file.txt' }, mockContext);
      expect(result).toBe('读取失败: disk failure');
    });
  });
});
