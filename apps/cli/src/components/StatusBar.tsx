import React from 'react';
import { Box, Text } from 'ink';

interface StatusBarProps {
  messageCount: number;
}

export function StatusBar({ messageCount }: StatusBarProps) {
  return (
    <Box justifyContent="space-between" paddingX={1}>
      <Text dimColor>Messages: {messageCount}</Text>
      <Text dimColor>rika-agent v0.1</Text>
    </Box>
  );
}
