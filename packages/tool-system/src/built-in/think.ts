import type { Tool } from '@rika-agent/shared';
import { z } from 'zod';

const ThinkParams = z.object({
  prompt: z.string().describe('要思考的问题或推理步骤'),
});

/**
 * Think 工具 — Agent 调用自身 LLM 进行深度推理。
 * 适用于复杂问题分解、多步骤推理等场景。
 */
export function createThinkTool(): Tool<z.infer<typeof ThinkParams>, string> {
  return {
    name: 'think',
    description:
      '使用 LLM 进行深度推理和思考。适合复杂问题分解、多步骤推理、方案对比等。在做出决策或回答复杂问题前，先用 think 工具组织思路。',
    parameters: ThinkParams,
    isReadOnly: true,
    isConcurrencySafe: true,

    async execute(input) {
      const { prompt } = ThinkParams.parse(input);
      // 这个工具的 execute 只是记录思考过程
      // 实际的 LLM 调用由 agent 循环处理
      // 这里返回思考提示，agent 循环会将结果展示给用户
      return `[思考过程]\n${prompt}\n\n请基于以上思考给出最终答案。`;
    },
  };
}
