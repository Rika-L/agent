import React, { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { ChatPanel } from './ChatPanel.js';
import { InputBar } from './InputBar.js';
import { StatusBar } from './StatusBar.js';
import { SettingsPanel } from './SettingsPanel.js';
import { useAgent } from '../hooks/useAgent.js';

export function App() {
  const { messages, sendMessage, connected, streaming, error, settings, updateSettings } = useAgent();
  const [mode, setMode] = useState<'chat' | 'settings'>('chat');

  useInput((_input, key) => {
    if (key.escape && mode === 'chat') {
      setMode('settings');
    }
  });

  if (mode === 'settings') {
    return (
      <SettingsPanel
        settings={settings}
        updateSettings={updateSettings}
        onClose={() => setMode('chat')}
      />
    );
  }

  return (
    <Box flexDirection="column" height="100%">
      <Box flexGrow={1} flexDirection="column">
        {error && (
          <Box padding={1} borderStyle="round" borderColor="red">
            <Text color="red">⚠ {error}</Text>
          </Box>
        )}
        <ChatPanel messages={messages} streaming={streaming} />
      </Box>
      <InputBar onSubmit={(text) => sendMessage(text, settings)} />
      <StatusBar connected={connected} streaming={streaming} messageCount={messages.length} provider={settings.provider} />
    </Box>
  );
}
