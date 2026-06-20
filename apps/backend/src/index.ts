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
import { modelsRoute } from './routes/models.js';
import { loadConfig } from './config.js';

const app = new Hono();

app.use('*', cors());
app.onError(errorMiddleware);

// 挂载路由
app.route('/api/v1/agent', agentRoutes);
app.route('/api/v1', healthRoutes);
app.route('/api/v1', modelsRoute);

// 加载配置
const config = loadConfig();

if (!config.openaiApiKey && !config.anthropicApiKey) {
  console.warn('⚠️  未配置 API 密钥。请创建 .env 文件并设置 OPENAI_API_KEY 或 ANTHROPIC_API_KEY');
  console.warn('   参考 .env.example 文件');
}

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`rika-agent 后端运行在 http://localhost:${info.port}`);
  console.log(`默认提供商: ${config.defaultProvider}, 模型: ${config.defaultModel}`);
});

export default app;
