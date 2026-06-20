import React from 'react';
import { Box, Text } from 'ink';
import TextInput from 'ink-text-input';

interface InputBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
}

export function InputBar({ value, onChange, onSubmit }: InputBarProps) {
  return (
    <Box borderStyle="single" paddingX={1}>
      <Text bold>&gt; </Text>
      <TextInput
        value={value}
        onChange={onChange}
        onSubmit={onSubmit}
        placeholder="Type your message..."
      />
    </Box>
  );
}
