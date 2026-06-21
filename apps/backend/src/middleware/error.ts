/**
 * 全局错误处理中间件。
 * 捕获所有未处理的错误并返回结构化 JSON。
 */

import type { ErrorHandler } from 'hono';

export const errorMiddleware: ErrorHandler = (err, c) => {
  console.error('Unhandled error:', err);
  return c.json(
    {
      error: {
        message: err.message ?? 'Internal server error',
        status: 500,
      },
    },
    500,
  );
};
