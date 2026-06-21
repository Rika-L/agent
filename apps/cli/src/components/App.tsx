import { execSync } from 'node:child_process';
import { Box, Text, useInput } from 'ink';
import React, { useState } from 'react';
import { executeCommand } from '../commands.js';
import type { CommandContext } from '../commands.js';
import { useAgent } from '../hooks/useAgent.js';
import { useModels } from '../hooks/useModels.js';
import { deleteProfile, listProfiles, loadProfile, saveProfile } from '../lib/profile-store.js';
import { ChatPanel } from './ChatPanel.js';
import { estimateTokens } from './ContextBar.js';
import { InputBar } from './InputBar.js';
import { SettingsPanel } from './SettingsPanel.js';
import { StatusBar } from './StatusBar.js';

export function App() {
  const {
    messages,
    sendMessage,
    connected,
    streaming,
    error,
    setError,
    clearMessages,
    settings,
    updateSettings,
    sessions,
    currentSessionId,
    currentSession,
    createSession,
    switchSession,
    deleteSession,
    renameSession,
    tokenUsage,
    cost,
  } = useAgent();
  const { providers, loading: modelsLoading } = useModels();
  const [mode, setMode] = useState<'chat' | 'settings'>('chat');

  useInput((_input, key) => {
    if (key.escape && mode === 'chat') {
      setMode('settings');
    }
  });

  if (mode === 'settings') {
    if (modelsLoading) {
      return (
        <Box padding={1}>
          <Text>正在获取模型列表...</Text>
        </Box>
      );
    }
    return (
      <SettingsPanel
        settings={settings}
        updateSettings={updateSettings}
        onClose={() => setMode('chat')}
        providers={providers}
      />
    );
  }

  const handleSubmit = (text: string) => {
    const ctx: CommandContext = {
      settings,
      updateSettings,
      clearMessages,
      setMode,
      exit: () => process.exit(0),
      setError,
      sessions: {
        list: () => {
          const all = sessions
            .map(
              (s) =>
                `${s.id === currentSessionId ? '→' : ' '} ${s.id}: ${s.title} — ${s.messageCount}条, ${s.tokenUsage.input}→${s.tokenUsage.output}`,
            )
            .join('\n');
          return `会话列表:\n${all}\n\n使用 /session <id> 切换`;
        },
        create: () => createSession(),
        switchTo: (id) => switchSession(id),
      },
      renameSession: (title) => renameSession(currentSessionId, title),
      mcp: {
        list: () => '(暂无 MCP 服务器)\n通过配置 ~/.config/rika-agent/mcp.json 添加',
      },
      profiles: {
        save: (name) => saveProfile(name, settings),
        load: (name) => {
          const p = loadProfile(name);
          if (p) updateSettings(p);
        },
        list: () => {
          const profiles = listProfiles();
          if (profiles.length === 0) return '(暂无方案)';
          return profiles.map((n) => `  ${n}`).join('\n');
        },
        delete: (name) => deleteProfile(name),
      },
      context: {
        title: currentSession?.title ?? '',
        messageCount: messages.length,
        tokenUsage,
        provider: settings.provider,
        model: settings.model,
        sessionId: currentSessionId,
      },
      git: {
        status: () => {
          try {
            return execSync('git status --short', { encoding: 'utf-8' });
          } catch {
            return '(不是 Git 仓库)';
          }
        },
        diff: () => {
          try {
            return execSync('git diff', { encoding: 'utf-8', maxBuffer: 1024 * 1024 });
          } catch {
            return '(无变更)';
          }
        },
        log: (n = 10) => {
          try {
            return execSync(`git log --oneline -${n}`, { encoding: 'utf-8' });
          } catch {
            return '(不是 Git 仓库)';
          }
        },
      },
    };
    if (executeCommand(text, ctx)) return;
    sendMessage(text, settings);
  };

  const contextUsed = estimateTokens(messages);
  const contextMax = 128000;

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
      <InputBar onSubmit={handleSubmit} />
      <StatusBar
        connected={connected}
        streaming={streaming}
        messageCount={messages.length}
        provider={settings.provider}
        model={settings.model}
        tokenUsage={tokenUsage}
        sessionTitle={currentSession?.title ?? '对话 1'}
        cost={cost}
        contextUsed={contextUsed}
        contextMax={contextMax}
      />
    </Box>
  );
}
