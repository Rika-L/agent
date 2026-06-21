import React from 'react';
import { Box, Text } from 'ink';

import { formatCost } from '../lib/cost-calc.js';

interface StatusBarProps {
  connected: boolean;
  streaming: boolean;
  messageCount: number;
  provider: string;
  tokenUsage: { input: number; output: number };
  sessionTitle: string;
  cost: number;
}

export function StatusBar({ connected, streaming, messageCount, provider, tokenUsage, sessionTitle, cost }: StatusBarProps) {
  return (
    <Box justifyContent="space-between" paddingX={1}>
      <Text dimColor>
        ● {connected ? '已连接' : '未连接'} | {streaming ? '▶ 流式' : '■ 空闲'} | {provider} | ⚡ {tokenUsage.input}→{tokenUsage.output} | 💰 {formatCost(cost)}
      </Text>
      <Text dimColor>
        {sessionTitle} | ESC 设置 | rika-agent v0.1 | {messageCount} 条
      </Text>
    </Box>
  );
}
