import { z } from 'zod';
import { exec } from 'child_process';
import { promisify } from 'util';
import type { Tool, ToolContext } from '@rika-agent/shared';

const execAsync = promisify(exec);

const BashParams = z.object({
  command: z.string().describe('要执行的 shell 命令'),
  timeout: z.number().optional().describe('超时时间(ms)'),
  workdir: z.string().optional().describe('工作目录'),
});

export function createBashTool(): Tool<z.infer<typeof BashParams>, string> {
  return {
    name: 'bash',
    description: '执行 shell 命令并返回输出结果',
    parameters: BashParams,
    isReadOnly: false,
    isConcurrencySafe: false,

    isDestructive(input) {
      const dangerous = ['rm -rf /', 'mkfs', 'dd if=', '> /dev/', ':(){'];
      return dangerous.some((d) => input.command.includes(d));
    },

    async execute(input, _context: ToolContext) {
      const { command, timeout = 30000, workdir } = BashParams.parse(input);
      try {
        const { stdout, stderr } = await execAsync(command, {
          timeout,
          cwd: workdir,
          maxBuffer: 10 * 1024 * 1024,
        });
        const MAX_OUTPUT_LENGTH = 5000;
        let output = stdout + (stderr ? `\nSTDERR:\n${stderr}` : '');
        if (output.length > MAX_OUTPUT_LENGTH) {
          output = output.slice(0, MAX_OUTPUT_LENGTH) + `\n... (输出截断, 共 ${output.length} 字符)`;
        }
        return output || '(无输出)';
      } catch (err: unknown) {
        if (err instanceof Error && 'killed' in err && err.killed) {
          return `命令超时 (${timeout}ms)`;
        }
        const message =
          err instanceof Error
            ? 'stderr' in err
              ? String((err as any).stderr)
              : err.message
            : String(err);
        return `命令执行失败: ${message}`;
      }
    },
  };
}
