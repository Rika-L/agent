import { describe, expect, it, vi } from 'vitest';
import { executeCommand } from '../commands.js';
import type { CommandContext } from '../commands.js';

function mockCtx(overrides?: Partial<CommandContext>): CommandContext {
  return {
    settings: { provider: 'openai', model: 'gpt-4.1', apiKey: '', reasoningDepth: 0 },
    updateSettings: vi.fn(),
    clearMessages: vi.fn(),
    setMode: vi.fn(),
    exit: vi.fn(),
    setError: vi.fn(),
    ...overrides,
  };
}

describe('executeCommand', () => {
  it('非命令文本返回 false', () => {
    expect(executeCommand('hello', mockCtx())).toBe(false);
    expect(executeCommand('正常聊天内容', mockCtx())).toBe(false);
  });

  it('/help 显示命令列表', () => {
    const ctx = mockCtx();
    executeCommand('/help', ctx);
    expect(ctx.setError).toHaveBeenCalledWith(expect.stringContaining('── 会话 ──'));
  });

  it('/h 是 /help 的别名', () => {
    const ctx = mockCtx();
    executeCommand('/h', ctx);
    expect(ctx.setError).toHaveBeenCalledWith(expect.stringContaining('── 会话 ──'));
  });

  it('/settings 打开设置面板', () => {
    const ctx = mockCtx();
    executeCommand('/settings', ctx);
    expect(ctx.setMode).toHaveBeenCalledWith('settings');
  });

  it('/model 切换模型', () => {
    const ctx = mockCtx();
    executeCommand('/model deepseek-v4-flash', ctx);
    expect(ctx.updateSettings).toHaveBeenCalledWith({ model: 'deepseek-v4-flash' });
  });

  it('/model 无参数时显示当前模型', () => {
    const ctx = mockCtx();
    executeCommand('/model', ctx);
    expect(ctx.setError).toHaveBeenCalledWith(expect.stringContaining('当前模型'));
  });

  it('/provider 切换提供商', () => {
    const ctx = mockCtx();
    executeCommand('/provider deepseek', ctx);
    expect(ctx.updateSettings).toHaveBeenCalledWith({ provider: 'deepseek' });
  });

  it('/provider 无参数时显示当前提供商', () => {
    const ctx = mockCtx();
    executeCommand('/provider', ctx);
    expect(ctx.setError).toHaveBeenCalledWith('当前提供商: openai');
  });

  it('/key 设置 API 密钥', () => {
    const ctx = mockCtx();
    executeCommand('/key sk-test', ctx);
    expect(ctx.updateSettings).toHaveBeenCalledWith({ apiKey: 'sk-test' });
  });

  it('/reasoning 无参数时显示当前深度', () => {
    const ctx = mockCtx();
    executeCommand('/reasoning', ctx);
    expect(ctx.setError).toHaveBeenCalledWith('当前推理深度: 0 (关闭)');
  });

  it('/reasoning 0-4 有效范围', () => {
    for (const n of [0, 1, 2, 3, 4]) {
      const ctx = mockCtx();
      executeCommand(`/reasoning ${n}`, ctx);
      expect(ctx.updateSettings).toHaveBeenCalledWith({ reasoningDepth: n });
    }
  });

  it('/reasoning 超出范围时报错', () => {
    const ctx = mockCtx();
    executeCommand('/reasoning 5', ctx);
    expect(ctx.setError).toHaveBeenCalledWith(expect.stringContaining('0-4'));
  });

  it('/reasoning 非数字时报错', () => {
    const ctx = mockCtx();
    executeCommand('/reasoning abc', ctx);
    expect(ctx.setError).toHaveBeenCalledWith(expect.stringContaining('0-4'));
  });

  it('/search 无参数时报错', () => {
    const ctx = mockCtx();
    executeCommand('/search', ctx);
    expect(ctx.setError).toHaveBeenCalledWith(expect.stringContaining('请指定搜索关键词'));
  });

  it('/find 是 /search 的别名', () => {
    const ctx = mockCtx({
      context: {
        title: 'test',
        messageCount: 5,
        tokenUsage: { input: 10, output: 20 },
        provider: 'openai',
        model: 'gpt-4.1',
        sessionId: 's1',
      },
    });
    executeCommand('/find test', ctx);
    expect(ctx.setError).toHaveBeenCalledWith(expect.stringContaining('搜索功能需要后端支持'));
  });

  it('/search 无 context 时提示不可用', () => {
    const ctx = mockCtx();
    executeCommand('/search keyword', ctx);
    expect(ctx.setError).toHaveBeenCalledWith('搜索不可用');
  });

  it('/clear 清空对话', () => {
    const ctx = mockCtx();
    executeCommand('/clear', ctx);
    expect(ctx.clearMessages).toHaveBeenCalledOnce();
  });

  it('/exit 退出程序', () => {
    const ctx = mockCtx();
    executeCommand('/exit', ctx);
    expect(ctx.exit).toHaveBeenCalledOnce();
  });

  it('/quit 是 /exit 的别名', () => {
    const ctx = mockCtx();
    executeCommand('/quit', ctx);
    expect(ctx.exit).toHaveBeenCalledOnce();
  });

  it('未知命令报错', () => {
    const ctx = mockCtx();
    executeCommand('/unknown', ctx);
    expect(ctx.setError).toHaveBeenCalledWith(expect.stringContaining('未知命令'));
  });
});
