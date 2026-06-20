/**
 * 健康检查和系统信息端点。
 */

import { Hono } from 'hono';

export const healthRoutes = new Hono();

healthRoutes.get('/health', (c) => {
  return c.json({
    status: 'ok',
    version: '0.0.1',
    uptime: process.uptime(),
  });
});
