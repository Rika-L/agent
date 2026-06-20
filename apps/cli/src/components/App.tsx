import React, { useState } from 'react';
import { Box, Text } from 'ink';
import { ChatPanel } from './ChatPanel.js';
import { InputBar } from './InputBar.js';
import { StatusBar } from './StatusBar.js';

export function App() {
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [input, setInput] = useState('');

  const handleSubmit = (value: string) => {
    setMessages((prev) => [...prev, { role: 'user', content: value }]);
    setInput('');
    // TODO: 在第二阶段连接到后端
  };

  return (
    <Box flexDirection="column" height="100%">
      <Box flexGrow={1} flexDirection="column">
        <ChatPanel messages={messages} />
      </Box>
      <InputBar value={input} onChange={setInput} onSubmit={handleSubmit} />
      <StatusBar messageCount={messages.length} />
    </Box>
  );
}
