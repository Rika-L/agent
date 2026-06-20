/**
 * @rika-agent/backend — Hono API 服务器。
 *
 * 用于 Agent 交互的 REST + SSE API。
 * 包含中间件和路由注册的入口点。
 */

import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { errorMiddleware } from './middleware/error.js';
import { agentRoutes } from './routes/agent.js';
import { healthRoutes } from './routes/health.js';

const app = new Hono();

// 全局中间件
app.use('*', cors());
app.use('*', errorMiddleware);

// 挂载路由
app.route('/api/v1/agent', agentRoutes);
app.route('/api/v1', healthRoutes);

const port = parseInt(process.env['PORT'] ?? '3000', 10);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`rika-agent backend running on http://localhost:${info.port}`);
});

export default app;
