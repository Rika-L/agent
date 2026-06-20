import React, { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import type { AgentSettings } from '../hooks/useAgent.js';

interface SettingsPanelProps {
  settings: AgentSettings;
  updateSettings: (s: Partial<AgentSettings>) => void;
  onClose: () => void;
}

const PROVIDERS = [
  { id: 'openai', name: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'o1', 'o3-mini'] },
  { id: 'anthropic', name: 'Anthropic', models: ['claude-3-opus-20240229', 'claude-3-sonnet-20240229', 'claude-3-haiku-20240307'] },
  { id: 'deepseek', name: 'DeepSeek', models: ['deepseek-chat', 'deepseek-reasoner'] },
] as const;

const REASONING_LEVELS = [
  { value: 0, label: '关闭' },
  { value: 1, label: '标准' },
  { value: 2, label: '深度' },
] as const;

export function SettingsPanel({ settings, updateSettings, onClose }: SettingsPanelProps) {
  const [focus, setFocus] = useState<'provider' | 'model' | 'apikey' | 'reasoning' | 'done'>('provider');
  const [selectedProviderIdx, setSelectedProviderIdx] = useState(
    Math.max(0, PROVIDERS.findIndex(p => p.id === settings.provider)),
  );
  const [selectedModelIdx, setSelectedModelIdx] = useState(0);
  const [apiKeyInput, setApiKeyInput] = useState(settings.apiKey ?? '');
  const [reasoningIdx, setReasoningIdx] = useState(settings.reasoningDepth ?? 0);
  const [saved, setSaved] = useState(false);

  const currentProvider = PROVIDERS[selectedProviderIdx]!;

  useInput((input, key) => {
    if (focus === 'done') {
      if (key.return) onClose();
      return;
    }

    if (key.escape) {
      onClose();
      return;
    }

    if (key.return && focus === 'apikey') {
      setFocus('reasoning');
      return;
    }

    if (key.return && focus === 'reasoning') {
      updateSettings({
        provider: currentProvider.id,
        model: currentProvider.models[selectedModelIdx] ?? currentProvider.models[0],
        apiKey: apiKeyInput || undefined,
        reasoningDepth: reasoningIdx,
      });
      setSaved(true);
      setFocus('done');
      return;
    }

    if (key.return && focus === 'provider') {
      setFocus('model');
      return;
    }

    if (key.return && focus === 'model') {
      setFocus('apikey');
      return;
    }

    if (focus === 'provider') {
      if (key.upArrow || input === 'k') {
        setSelectedProviderIdx(i => Math.max(0, i - 1));
      } else if (key.downArrow || input === 'j') {
        setSelectedProviderIdx(i => Math.min(PROVIDERS.length - 1, i + 1));
      }
    } else if (focus === 'model') {
      const models = currentProvider.models;
      if (key.upArrow || input === 'k') {
        setSelectedModelIdx(i => Math.max(0, i - 1));
      } else if (key.downArrow || input === 'j') {
        setSelectedModelIdx(i => Math.min(models.length - 1, i + 1));
      }
    } else if (focus === 'apikey') {
      if (key.backspace || key.delete) {
        setApiKeyInput(prev => prev.slice(0, -1));
      } else if (!key.ctrl && !key.meta && !key.shift && input) {
        setApiKeyInput(prev => prev + input);
      }
    } else if (focus === 'reasoning') {
      if (key.leftArrow || input === 'h') {
        setReasoningIdx(i => Math.max(0, i - 1));
      } else if (key.rightArrow || input === 'l') {
        setReasoningIdx(i => Math.min(REASONING_LEVELS.length - 1, i + 1));
      }
    }
  });

  if (saved && focus === 'done') {
    return (
      <Box flexDirection="column" padding={2}>
        <Text bold color="green">✓ 设置已保存</Text>
        <Text dimColor>按 Enter 返回聊天</Text>
      </Box>
    );
  }

  const focusColor = (section: string) => (focus === section ? 'cyan' : undefined);

  return (
    <Box flexDirection="column" padding={2} gap={1}>
      <Text bold underline>⚙ 设置</Text>
      <Text dimColor>ESC 返回 | ↑↓ 选择 | Enter 确认</Text>

      <Box flexDirection="column" marginTop={1}>
        <Text bold>AI 提供商</Text>
        {PROVIDERS.map((p, i) => (
          <Text key={p.id} color={focusColor('provider')}>
            {focus === 'provider' && i === selectedProviderIdx ? '▸ ' : '  '}
            {i === selectedProviderIdx ? '●' : '○'} {p.name}
          </Text>
        ))}
      </Box>

      <Box flexDirection="column" marginTop={1}>
        <Text bold>模型</Text>
        {currentProvider.models.map((m, i) => (
          <Text key={m} color={focusColor('model')}>
            {focus === 'model' && i === selectedModelIdx ? '▸ ' : '  '}
            {i === selectedModelIdx ? '●' : '○'} {m}
          </Text>
        ))}
      </Box>

      <Box flexDirection="column" marginTop={1}>
        <Text bold>API 密钥</Text>
        <Text color={focusColor('apikey')}>
          {focus === 'apikey' ? '▸ ' : '  '}
          {apiKeyInput
            ? '•'.repeat(Math.min(apiKeyInput.length, 20))
            : <Text dimColor>输入密钥（留空使用 .env）</Text>}
        </Text>
      </Box>

      <Box flexDirection="column" marginTop={1}>
        <Text bold>推理深度</Text>
        <Text color={focusColor('reasoning')}>
          {'  '}
          {REASONING_LEVELS.map((r, i) => (
            <Text key={r.value} color={i === reasoningIdx ? 'cyan' : undefined}>
              {i === reasoningIdx ? '◉' : '○'} {r.label}{' '}
            </Text>
          ))}
        </Text>
      </Box>

      {focus !== 'done' && (
        <Box marginTop={1}>
          <Text dimColor>切换到 reason 并回车以保存</Text>
        </Box>
      )}
    </Box>
  );
}
