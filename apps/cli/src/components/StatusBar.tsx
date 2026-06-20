import React from 'react';
import { Box, Text } from 'ink';

interface StatusBarProps {
  connected: boolean;
  streaming: boolean;
  messageCount: number;
  provider: string;
}

export function StatusBar({ connected, streaming, messageCount, provider }: StatusBarProps) {
  return (
    <Box justifyContent="space-between" paddingX={1}>
      <Text dimColor>
        {connected ? '● 已连接' : '○ 未连接'} | {streaming ? '▶ 流式输出中' : '■ 空闲'} | {provider}
      </Text>
      <Text dimColor>
        ESC 设置 | rika-agent v0.1 | {messageCount} 条
      </Text>
    </Box>
  );
}
