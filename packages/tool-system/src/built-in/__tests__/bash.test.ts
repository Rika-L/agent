import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ToolContext } from '@rika-agent/shared';
import { createBashTool } from '../bash.js';

const mockContext: ToolContext = {
  sessionId: 'test-session',
  workingDirectory: '/tmp',
  env: {},
  signal: new AbortController().signal,
};

// vi.mock is hoisted; factory must not reference outer variables.
// We access the mock via dynamic import in each test.
vi.mock('child_process', () => ({ exec: vi.fn() }));

describe('bash tool', () => {
  let tool: ReturnType<typeof createBashTool>;

  beforeEach(() => {
    vi.clearAllMocks();
    tool = createBashTool();
  });

  describe('metadata', () => {
    it('should have correct name and description', () => {
      expect(tool.name).toBe('bash');
      expect(tool.description).toBe('执行 shell 命令并返回输出结果');
    });

    it('should default to non-readonly (requires permission)', () => {
      expect(tool.isReadOnly).toBe(false);
    });

    it('should default to non-concurrency-safe', () => {
      expect(tool.isConcurrencySafe).toBe(false);
    });

    it('should have a Zod schema for parameters', () => {
      expect(tool.parameters).toBeDefined();
    });
  });

  describe('input validation', () => {
    it('should accept valid input with just command', () => {
      const result = tool.parameters.safeParse({ command: 'ls -la' });
      expect(result.success).toBe(true);
    });

    it('should accept input with all optional fields', () => {
      const result = tool.parameters.safeParse({
        command: 'npm test',
        timeout: 10000,
        workdir: '/home/project',
      });
      expect(result.success).toBe(true);
    });

    it('should reject input without command', () => {
      const result = tool.parameters.safeParse({});
      expect(result.success).toBe(false);
    });

    it('should reject input with non-string command', () => {
      const result = tool.parameters.safeParse({ command: 123 });
      expect(result.success).toBe(false);
    });
  });

  describe('isDestructive', () => {
    it('should detect rm -rf / as destructive', () => {
      const result = tool.isDestructive?.({ command: 'rm -rf /' });
      expect(result).toBe(true);
    });

    it('should detect mkfs as destructive', () => {
      const result = tool.isDestructive?.({
        command: 'mkfs.ext4 /dev/sda',
      });
      expect(result).toBe(true);
    });

    it('should detect dd if= as destructive', () => {
      const result = tool.isDestructive?.({
        command: 'dd if=/dev/zero of=/dev/sda',
      });
      expect(result).toBe(true);
    });

    it('should not flag safe commands as destructive', () => {
      const result = tool.isDestructive?.({ command: 'ls -la' });
      expect(result).toBe(false);
    });
  });

  describe('execute', () => {
    // child_process.exec has complex overloads incompatible with mock
    // signatures. Use as any to bypass strict type checking on mocks.
    async function mockExecCallback(
      fn: (cb: Function) => void,
    ): Promise<void> {
      const { exec } = await import('child_process');
      (exec as any).mockImplementation(
        (_cmd: string, _opts: unknown, cb: Function) => {
          fn(cb);
        },
      );
    }

    it('should return stdout on successful execution', async () => {
      await mockExecCallback(
        (cb: Function) => cb(null, { stdout: 'hello world\n', stderr: '' }),
      );

      const result = await tool.execute({ command: 'echo hello' }, mockContext);
      expect(result).toBe('hello world\n');
    });

    it('should include stderr when present', async () => {
      await mockExecCallback(
        (cb: Function) => cb(null, { stdout: 'out', stderr: 'warn: something' }),
      );

      const result = await tool.execute({ command: 'cmd' }, mockContext);
      expect(result).toContain('STDERR');
      expect(result).toContain('warn: something');
    });

    it('should return "(无输出)" when both stdout and stderr are empty', async () => {
      await mockExecCallback(
        (cb: Function) => cb(null, { stdout: '', stderr: '' }),
      );

      const result = await tool.execute({ command: 'silent' }, mockContext);
      expect(result).toBe('(无输出)');
    });

    it('should return timeout message when killed by timeout', async () => {
      const err = new Error('command timed out') as Error & { killed: boolean };
      err.killed = true;
      await mockExecCallback((cb: Function) => cb(err));

      const result = await tool.execute({ command: 'sleep 100' }, mockContext);
      expect(result).toBe('命令超时 (30000ms)');
    });

    it('should return error message on command failure', async () => {
      await mockExecCallback((cb: Function) => cb(new Error('command not found')));

      const result = await tool.execute({ command: 'invalid_command' }, mockContext);
      expect(result).toBe('命令执行失败: command not found');
    });

    it('should use provided timeout', async () => {
      const { exec } = await import('child_process');
      (exec as any).mockImplementation(
        (_cmd: string, _opts: { timeout?: number }, cb: Function) => {
          expect(_opts.timeout).toBe(5000);
          cb(null, { stdout: 'ok', stderr: '' });
        },
      );

      await tool.execute({ command: 'echo hi', timeout: 5000 }, mockContext);
      expect(exec).toHaveBeenCalled();
    });

    it('should pass workdir to exec', async () => {
      const { exec } = await import('child_process');
      (exec as any).mockImplementation(
        (_cmd: string, _opts: { cwd?: string }, cb: Function) => {
          expect(_opts.cwd).toBe('/my/project');
          cb(null, { stdout: 'ok', stderr: '' });
        },
      );

      await tool.execute({ command: 'pwd', workdir: '/my/project' }, mockContext);
      expect(exec).toHaveBeenCalled();
    });
  });
});
