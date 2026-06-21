/**
 * @rika-agent/backend — Hono API 服务器。
 *
 * 用于 Agent 交互的 REST + SSE API。
 * 包含中间件和路由注册的入口点。
 */

import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { loadConfig } from './config.js';
import { logger } from './logger.js';
import { errorMiddleware } from './middleware/error.js';
import { agentRoutes } from './routes/agent.js';
import { healthRoutes } from './routes/health.js';
import { modelsRoute } from './routes/models.js';

const app = new Hono();

app.use('*', cors());
app.onError(errorMiddleware);

// 挂载路由
app.route('/api/v1/agent', agentRoutes);
app.route('/api/v1', healthRoutes);
app.route('/api/v1', modelsRoute);

// 加载配置
const config = loadConfig();

logger.info(`rika-agent 后端启动, 端口: ${config.port}`);
logger.info(`默认提供商: ${config.defaultProvider}, 模型: ${config.defaultModel}`);

serve({ fetch: app.fetch, port: config.port }, (info) => {
  logger.info(`rika-agent 后端运行在 http://localhost:${info.port}`);
});

export default app;
