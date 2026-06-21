import type { Tool } from '@rika-agent/shared';
import { z } from 'zod';

const SubAgentParams = z.object({
  task: z.string().describe('要执行的具体任务描述'),
  context: z.string().optional().describe('背景上下文信息'),
});

/**
 * SubAgent 工具 — 创建一个子代理执行独立任务。
 * 子代理有独立的对话上下文，执行完成后返回结果。
 * 适用于：代码审查、文件分析、多步骤研究等。
 */
export function createSubAgentTool(): Tool {
  return {
    name: 'subagent',
    description:
      '创建一个子代理执行独立任务，适用于需要专注处理的子任务，如代码审查、文件分析、多步骤研究等。子代理有独立的上下文，完成后返回结果。',
    parameters: SubAgentParams,
    isReadOnly: true,
    isConcurrencySafe: true,

    async execute(input) {
      const { task, context } = SubAgentParams.parse(input);
      const prompt = context
        ? `【子任务】\n背景上下文:\n${context}\n\n任务:\n${task}\n\n请独立完成此任务并输出结果。`
        : `【子任务】\n${task}\n\n请独立完成此任务并输出结果。`;
      return `[子代理任务]\n${prompt}\n\n（子代理结果将由 LLM 在下一轮生成）`;
    },
  };
}
