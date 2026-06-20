import React, { useState } from 'react';
import { Box, Text } from 'ink';
import { useInput } from 'ink';

interface InputBarProps {
  onSubmit: (value: string) => void;
}

export function InputBar({ onSubmit }: InputBarProps) {
  const [value, setValue] = useState('');

  useInput((input, key) => {
    if (key.return && value.trim()) {
      onSubmit(value.trim());
      setValue('');
    } else if (key.backspace || key.delete) {
      setValue(prev => prev.slice(0, -1));
    } else if (!key.ctrl && !key.meta && !key.shift && input) {
      setValue(prev => prev + input);
    }
  });

  return (
    <Box borderStyle="single" paddingX={1}>
      <Text bold color="green">&gt; </Text>
      <Text>{value || <Text dimColor>输入消息...</Text>}</Text>
    </Box>
  );
}
