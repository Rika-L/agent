import { Box, Text } from 'ink';
import React from 'react';

interface DiffViewerProps {
  content: string;
  maxLines?: number;
}

export function isDiffOutput(output: unknown): boolean {
  const s = String(output);
  return s.includes('diff --git') || s.includes('--- a/') || s.includes('+++ b/');
}

export function DiffViewer({ content, maxLines = 30 }: DiffViewerProps) {
  const lines = content.split('\n').slice(0, maxLines);
  const totalLines = content.split('\n').length;
  const truncated = lines.length < totalLines;

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingX={1}>
      {lines.map((line, i) => {
        if (line.startsWith('+') && !line.startsWith('+++')) {
          return (
            <Text key={i} color="green">
              {line}
            </Text>
          );
        }
        if (line.startsWith('-') && !line.startsWith('---')) {
          return (
            <Text key={i} color="red">
              {line}
            </Text>
          );
        }
        if (line.startsWith('@@')) {
          return (
            <Text key={i} color="cyan">
              {line}
            </Text>
          );
        }
        if (line.startsWith('diff --git')) {
          return (
            <Text key={i} bold color="yellow">
              {line}
            </Text>
          );
        }
        return (
          <Text key={i} dimColor>
            {line}
          </Text>
        );
      })}
      {truncated && <Text dimColor>... (截断, 共 {totalLines} 行)</Text>}
    </Box>
  );
}
