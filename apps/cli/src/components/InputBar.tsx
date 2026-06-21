import { Box, Text } from 'ink';
import { useInput } from 'ink';
import React, { useState } from 'react';
import { COMMANDS } from '../commands.js';

interface InputBarProps {
  onSubmit: (value: string) => void;
}

const MAX_HINTS = 8;

export function InputBar({ onSubmit }: InputBarProps) {
  const [value, setValue] = useState('');

  const showHints = value.startsWith('/');
  const cmdPrefix = value.slice(1).toLowerCase();
  const matching = showHints
    ? COMMANDS.filter((c) => c.name.startsWith(cmdPrefix) || c.aliases.some((a) => a.startsWith(cmdPrefix))).slice(
        0,
        MAX_HINTS,
      )
    : [];

  useInput((input, key) => {
    if (key.return && value.trim()) {
      onSubmit(value.trim());
      setValue('');
    } else if (key.backspace || key.delete) {
      setValue((prev) => prev.slice(0, -1));
    } else if (key.tab && matching.length === 1) {
      setValue(`/${matching[0]!.name} `);
    } else if (!key.ctrl && !key.meta && !key.shift && input) {
      setValue((prev) => prev + input);
    }
  });

  return (
    <Box flexDirection="column">
      {showHints && matching.length > 0 && (
        <Box borderStyle="round" borderColor="cyan" flexDirection="column" paddingX={1} paddingY={0} marginBottom={1}>
          <Text dimColor>命令 (Tab 补全)</Text>
          {matching.map((cmd) => {
            const aliasMatch = cmd.aliases.find((a) => a.startsWith(cmdPrefix));
            const display = aliasMatch ? `/${aliasMatch}` : `/${cmd.name}`;
            return (
              <Text key={cmd.name}>
                <Text bold color="cyan">
                  {display}
                </Text>
                <Text dimColor> {cmd.description}</Text>
              </Text>
            );
          })}
        </Box>
      )}
      <Box borderStyle="single" paddingX={1}>
        <Text bold color="green">
          &gt;{' '}
        </Text>
        <Text>{value || <Text dimColor>输入消息... ( / 查看命令)</Text>}</Text>
      </Box>
      <Box justifyContent="space-between" paddingX={1}>
        <Text dimColor>ESC 设置 · Ctrl+C 中断 · Tab 补全</Text>
      </Box>
    </Box>
  );
}
