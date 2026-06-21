import { Box, Text } from 'ink';
import React from 'react';
import type { DisplayMessage } from '../hooks/useAgent.js';
import { DiffViewer, isDiffOutput } from './DiffViewer.js';
import { isLargeOutput, saveLargeOutput } from '../lib/save-output.js';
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
            <Box flexDirection="column" marginLeft={2} marginTop={1}>
              {msg.toolCalls.map((tc, i) => {
                const result = msg.toolResults?.find((r) => r.toolCallId === tc.id);
                return (
                  <Box key={tc.id} flexDirection="column">
                    <Text dimColor>
                      🔧 {tc.name}({JSON.stringify(tc.input).slice(0, 100)}){result ? ' ✓' : ' ...'}
                    </Text>
                    {result && (
                      <Box flexDirection="column" marginLeft={2}>
                        <Text color={result.result.isError ? 'red' : 'green'}>
                          {result.result.isError ? '✗' : '✓'} {tc.name}
                        </Text>
                        {isDiffOutput(result.result.output) ? (
                          <DiffViewer content={String(result.result.output)} />
                        ) : isLargeOutput(String(result.result.output)) ? (
                          <Box flexDirection="column">
                            <Text dimColor>输出较长 ({String(result.result.output).length} 字符)</Text>
                            <Text dimColor>已保存到: {saveLargeOutput(String(result.result.output), tc.name)}</Text>
                          </Box>
                        ) : (
                          <Box flexDirection="column">
                            <Text dimColor>{String(result.result.output).slice(0, 300)}</Text>
                            {String(result.result.output).length > 300 && <Text dimColor>...(输出较长，已截断)</Text>}
                          </Box>
                        )}
                      </Box>
                    )}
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
