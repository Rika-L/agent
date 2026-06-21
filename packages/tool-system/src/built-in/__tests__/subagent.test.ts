import { describe, it, expect } from 'vitest';
import { createSubAgentTool } from '../subagent.js';

describe('subagent tool', () => {
  const tool = createSubAgentTool();

  it('返回子代理任务格式', async () => {
    const result = await tool.execute({ task: '审查这个函数' }, {} as any);
    expect(result).toContain('[子代理任务]');
    expect(result).toContain('审查这个函数');
  });

  it('包含可选的上下文', async () => {
    const result = await tool.execute({ task: '分析代码', context: '这是一个排序算法' }, {} as any);
    expect(result).toContain('排序算法');
  });

  it('元数据正确', () => {
    expect(tool.name).toBe('subagent');
    expect(tool.isReadOnly).toBe(true);
    expect(tool.isConcurrencySafe).toBe(true);
  });
});
