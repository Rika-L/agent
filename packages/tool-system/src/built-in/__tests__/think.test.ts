import { describe, it, expect } from 'vitest';
import { createThinkTool } from '../think.js';

describe('think tool', () => {
  const tool = createThinkTool();

  it('执行时返回思考格式', async () => {
    const result = await tool.execute({ prompt: '分析这个问题的解决方案' }, {} as any);
    expect(result).toContain('[思考过程]');
    expect(result).toContain('分析这个问题的解决方案');
  });

  it('元数据正确', () => {
    expect(tool.name).toBe('think');
    expect(tool.isReadOnly).toBe(true);
    expect(tool.isConcurrencySafe).toBe(true);
  });
});
