#!/bin/bash
# 测量后端启动时间
# 启动后端服务，等待就绪，然后通过健康检查端点验证

set -euo pipefail

echo "=== 启动时间测试 ==="
for i in 1 2 3; do
  START=$(date +%s%N)
  timeout 5 pnpm exec tsx apps/backend/src/index.ts 2>/dev/null &
  PID=$!
  sleep 2
  curl -sf http://localhost:3000/api/v1/health > /dev/null 2>&1 && echo "✓ 尝试 $i: 启动成功" || echo "✗ 尝试 $i: 启动失败"
  kill $PID 2>/dev/null
  END=$(date +%s%N)
  ELAPSED=$(( (END - START) / 1000000 ))
  echo "  耗时: ${ELAPSED}ms"
done
