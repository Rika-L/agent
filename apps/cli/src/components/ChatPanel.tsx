import React from 'react';
import { Box, Text } from 'ink';

interface ChatPanelProps {
  messages: Array<{ role: string; content: string }>;
}

export function ChatPanel({ messages }: ChatPanelProps) {
  return (
    <Box flexDirection="column" padding={1}>
      {messages.length === 0 && (
        <Text dimColor>Welcome to rika-agent. Type a message to begin.</Text>
      )}
      {messages.map((msg, i) => (
        <Box key={i} flexDirection="column" marginBottom={1}>
          <Text bold color={msg.role === 'user' ? 'green' : 'blue'}>
            {msg.role === 'user' ? 'You' : 'Agent'}
          </Text>
          <Text>{msg.content}</Text>
        </Box>
      ))}
    </Box>
  );
}
