import { Box, Text } from 'ink';
import React from 'react';

import { formatCost } from '../lib/cost-calc.js';
import { formatModel } from '../lib/model-aliases.js';
import { ContextBar } from './ContextBar.js';

interface StatusBarProps {
  connected: boolean;
  streaming: boolean;
  messageCount: number;
  provider: string;
  model: string;
  tokenUsage: { input: number; output: number };
  sessionTitle: string;
  cost: number;
  contextUsed: number;
  contextMax: number;
}

export function StatusBar({
  connected,
  streaming,
  messageCount,
  provider,
  model,
  tokenUsage,
  sessionTitle,
  cost,
  contextUsed,
  contextMax,
}: StatusBarProps) {
  return (
    <Box flexDirection="column">
      <ContextBar usedTokens={contextUsed} maxTokens={contextMax} />
      <Box justifyContent="space-between" paddingX={1}>
        <Text dimColor>
          ● {connected ? '已连接' : '未连接'} | {streaming ? '▶ 流式' : '■ 空闲'} | {formatModel(model)} | ⚡{' '}
          {tokenUsage.input}→{tokenUsage.output}
        </Text>
        <Text dimColor>
          📋 {sessionTitle} | 💰 {formatCost(cost)} | {messageCount} 条
        </Text>
      </Box>
    </Box>
  );
}
