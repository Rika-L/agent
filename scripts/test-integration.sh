#!/bin/bash
# 端到端集成测试
set -e

echo "=== 启动后端 ==="
pnpm exec tsx apps/backend/src/index.ts &
BACKEND_PID=$!
sleep 3

echo "=== 健康检查 ==="
curl -sf http://localhost:3000/api/v1/health > /dev/null && echo "✓ 后端健康" || { echo "✗ 后端未启动"; exit 1; }

echo "=== 测试: 无密钥请求应返回 error 事件 ==="
RESULT=$(timeout 10 curl -s -N -X POST http://localhost:3000/api/v1/agent/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"hi"}' 2>&1)
echo "$RESULT" | grep -q "error" && echo "✓ error 事件已收到" || echo "✗ 未收到 error 事件"

echo "=== 测试: 模型列表 API ==="
curl -sf http://localhost:3000/api/v1/models > /dev/null && echo "✓ 模型列表 API 可用" || echo "✗ 模型列表 API 失败"

echo "=== 测试: 健康检查 ==="
curl -sf http://localhost:3000/api/v1/health > /dev/null && echo "✓ 健康检查通过" || echo "✗ 健康检查失败"

echo "=== 清理 ==="
kill $BACKEND_PID 2>/dev/null
echo "=== 集成测试完成 ==="
