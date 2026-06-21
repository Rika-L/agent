import { Box, Text, useInput } from 'ink';
import React, { useState, useCallback } from 'react';
import type { AgentSettings } from '../hooks/useAgent.js';
import type { ModelProvider } from '../hooks/useModels.js';

interface SettingsPanelProps {
  settings: AgentSettings;
  updateSettings: (s: Partial<AgentSettings>) => void;
  onClose: () => void;
  providers: ModelProvider[];
}

type Field = 'provider' | 'model' | 'apikey' | 'reasoning';

const REASONING_LABELS = ['关闭', '低', '中', '高', '深度思考'];

export function SettingsPanel({ settings, updateSettings, onClose, providers }: SettingsPanelProps) {
  const [focus, setFocus] = useState<Field>('provider');
  const [editKey, setEditKey] = useState(false);
  const [keyInput, setKeyInput] = useState(settings.apiKey ?? '');

  const selProvider = providers.find((p) => p.id === settings.provider);
  if (!selProvider) return null;

  const selModelIdx = selProvider.models.indexOf(settings.model);
  const providerIdx = providers.findIndex((p) => p.id === settings.provider);

  const save = useCallback(
    (s: Partial<AgentSettings>) => {
      updateSettings(s);
    },
    [updateSettings],
  );

  const fields: Field[] = ['provider', 'model', 'apikey', 'reasoning'];
  const focusIdx = fields.indexOf(focus);

  useInput((input, key) => {
    if (key.escape) {
      save({ apiKey: keyInput || undefined });
      onClose();
      return;
    }
    if (editKey) {
      if (key.return) {
        setEditKey(false);
        save({ apiKey: keyInput || undefined });
        return;
      }
      if (key.backspace || key.delete) {
        setKeyInput((p) => p.slice(0, -1));
        return;
      }
      if (input && !key.ctrl && !key.meta) {
        setKeyInput((p) => p + input);
        return;
      }
      return;
    }
    if (key.upArrow || input === 'k') {
      setFocus(fields[Math.max(0, focusIdx - 1)]!);
      return;
    }
    if (key.downArrow || input === 'j') {
      setFocus(fields[Math.min(fields.length - 1, focusIdx + 1)]!);
      return;
    }
    if (key.return && focus === 'apikey') {
      setEditKey(true);
      return;
    }
    if (key.leftArrow || input === 'h') {
      if (focus === 'provider') {
        const p = providers[(providerIdx - 1 + providers.length) % providers.length]!;
        save({ provider: p.id, model: p.models[0] });
      } else if (focus === 'model') {
        const m = (selModelIdx - 1 + selProvider.models.length) % selProvider.models.length;
        save({ model: selProvider.models[m] });
      } else if (focus === 'reasoning') {
        save({ reasoningDepth: ((settings.reasoningDepth ?? 0) - 1 + 5) % 5 });
      }
      return;
    }
    if (key.rightArrow || input === 'l') {
      if (focus === 'provider') {
        const p = providers[(providerIdx + 1) % providers.length]!;
        save({ provider: p.id, model: p.models[0] });
      } else if (focus === 'model') {
        const m = (selModelIdx + 1) % selProvider.models.length;
        save({ model: selProvider.models[m] });
      } else if (focus === 'reasoning') {
        save({ reasoningDepth: ((settings.reasoningDepth ?? 0) + 1) % 5 });
      }
      return;
    }
  });

  return (
    <Box flexDirection="column" padding={1}>
      <Text bold>⚙ 设置</Text>
      <Text dimColor>↑↓ 选择 · ←→ 切换 · Enter编辑密钥 · ESC返回</Text>
      <Box flexDirection="column" marginTop={1} gap={0}>
        {fields.map((f) => {
          const active = focus === f;
          const editing = active && editKey;
          let value: string;
          if (f === 'provider') value = selProvider.name;
          else if (f === 'model') value = settings.model;
          else if (f === 'apikey') value = keyInput ? '•'.repeat(Math.min(keyInput.length, 20)) : '(使用 .env)';
          else value = REASONING_LABELS[settings.reasoningDepth ?? 0] ?? '关闭';
          return (
            <Box key={f} justifyContent="space-between">
              <Text bold={active} color={active ? 'cyan' : undefined}>
                {active ? ' ▸' : '  '}{' '}
                {f === 'provider' ? 'AI 提供商' : f === 'model' ? '模型' : f === 'apikey' ? 'API 密钥' : '推理深度'}
              </Text>
              <Text color={active ? 'cyan' : undefined}>{editing ? `${keyInput || ''}` : `[${value}]`}</Text>
            </Box>
          );
        })}
      </Box>
      <Box marginTop={1}>
        <Text dimColor>ESC 返回后自动保存</Text>
      </Box>
    </Box>
  );
}
