import { Box, Text } from 'ink';
import React from 'react';
import type { DisplayMessage } from '../hooks/useAgent.js';
import { MarkdownRenderer } from './MarkdownRenderer.js';

interface ChatPanelProps {
  messages: DisplayMessage[];
  streaming?: boolean;
}

export function ChatPanel({ messages, streaming }: ChatPanelProps) {
  return (
    <Box flexDirection="column" flexGrow={1} padding={1}>
      {messages.length === 0 && <Text dimColor>欢迎使用 rika-agent。输入消息开始对话。</Text>}
      {messages.map((msg) => (
        <Box key={msg.id} flexDirection="column" marginBottom={1}>
          <Text bold color={msg.role === 'user' ? 'green' : 'cyan'}>
            {msg.role === 'user' ? '▸ 你' : '▸ Agent'}
          </Text>
          {msg.content ? <MarkdownRenderer content={msg.content} /> : streaming ? <Text dimColor>...</Text> : null}
          {msg.toolCalls && msg.toolCalls.length > 0 && (
            <Box flexDirection="column" marginLeft={1} marginTop={1} gap={0}>
              {msg.toolCalls.map((tc) => {
                const result = msg.toolResults?.find(r => r.toolCallId === tc.id);
                return (
                  <Box key={tc.id} borderStyle="single" borderColor={result ? 'green' : 'yellow'} paddingX={1}>
                    <Text dimColor>
                      {result ? '✓' : '○'} {tc.name}({JSON.stringify(tc.input).slice(0, 80)})
                    </Text>
                  </Box>
                );
              })}
            </Box>
          )}
        </Box>
      ))}
    </Box>
  );
}
