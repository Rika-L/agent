import { Box, Text } from 'ink';
import React from 'react';

interface ContextBarProps {
  /** 估算的已用 token (输入+输出) */
  usedTokens: number;
  /** 上下文窗口上限 */
  maxTokens: number;
}

export function ContextBar({ usedTokens, maxTokens }: ContextBarProps) {
  const pct = Math.min(100, Math.round((usedTokens / maxTokens) * 100));
  const barWidth = 20;
  const filled = Math.round((pct / 100) * barWidth);
  const empty = barWidth - filled;

  let color: string;
  if (pct > 90) color = 'red';
  else if (pct > 70) color = 'yellow';
  else color = 'green';

  return (
    <Box>
      <Text>
        <Text color={color}>{'█'.repeat(filled)}</Text>
        <Text dimColor>{'░'.repeat(empty)}</Text>
        <Text>
          {' '}
          {pct}% ({usedTokens.toLocaleString()}/{maxTokens.toLocaleString()})
        </Text>
      </Text>
    </Box>
  );
}

/** 估算消息列表占用的 token 数 (简单估算: 每字符约 0.25 token) */
export function estimateTokens(messages: Array<{ content: string }>): number {
  let total = 0;
  for (const m of messages) {
    total += Math.ceil(m.content.length * 0.25);
  }
  // 加上每条消息的开销 (~4 tokens)
  total += messages.length * 4;
  // 加上系统提示词的固定开销
  return total;
}
