/**
 * Agent 聊天和工具执行路由。
 *
 * POST /chat — 发送消息（SSE 流响应）
 * POST /interrupt — 中断当前生成
 */

import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { AgentEvent, AgentTerminal } from '@rika-agent/shared';
import { createAgentService } from '../services/agent-service.js';

export const agentRoutes = new Hono();
const agentService = createAgentService();

agentRoutes.post('/chat', async (c) => {
  const { message } = await c.req.json<{ message: string }>();

  return streamSSE(c, async (stream) => {
    const generator = agentService.processMessage(message, []);

    try {
      for await (const event of generator) {
        if (event.type === 'text_delta') {
          await stream.writeSSE({
            data: JSON.stringify(event),
            event: 'delta',
          });
        } else if (event.type === 'tool_use') {
          await stream.writeSSE({
            data: JSON.stringify(event),
            event: 'tool_use',
          });
        } else if (event.type === 'tool_result') {
          await stream.writeSSE({
            data: JSON.stringify(event),
            event: 'tool_result',
          });
        } else if (event.type === 'done') {
          await stream.writeSSE({
            data: JSON.stringify(event),
            event: 'done',
          });
        }
      }
    } finally {
      await stream.close();
    }
  });
});

agentRoutes.post('/interrupt', (c) => {
  agentService.interrupt();
  return c.json({ status: 'interrupted' });
});
