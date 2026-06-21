/**
 * Agent 聊天和工具执行路由。
 *
 * POST /chat — 发送消息（SSE 流响应）
 * POST /interrupt — 中断当前生成
 */

import type { AgentEvent, AgentTerminal } from '@rika-agent/shared';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { z } from 'zod';
import { loadConfig } from '../config.js';
import { createAgentService } from '../services/agent-service.js';

const ChatSchema = z.object({
  message: z.string().min(1, '消息不能为空').max(10000, '消息过长'),
  settings: z.object({
    provider: z.string().optional(),
    model: z.string().optional(),
    apiKey: z.string().optional(),
    reasoningDepth: z.number().int().min(0).max(4).optional(),
  }).optional(),
});

export const agentRoutes = new Hono();
const agentService = createAgentService();

agentRoutes.post('/chat', async (c) => {
  const parsed = ChatSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: parsed.error.errors.map(e => e.message).join(', ') }, 400);
  }
  const { message, settings } = parsed.data;

  return streamSSE(c, async (stream) => {
    const runtimeConfig = loadConfig();
    const generator = agentService.processMessage(message, runtimeConfig, settings);

    // 发送心跳保持 SSE 连接活跃
    const heartbeat = setInterval(async () => {
      try {
        await stream.writeSSE({ data: '{}', event: 'heartbeat' });
      } catch { clearInterval(heartbeat); }
    }, 15000);

    try {
      for await (const event of generator) {
        if (event.type === 'text_delta') {
          if (!event.content) continue; // 跳过空内容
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
        } else if (event.type === 'error') {
          await stream.writeSSE({
            data: JSON.stringify(event),
            event: 'error',
          });
        }
      }
    } finally {
      clearInterval(heartbeat);
      await stream.close();
    }
  });
});

agentRoutes.post('/interrupt', (c) => {
  agentService.interrupt();
  return c.json({ status: 'interrupted' });
});
