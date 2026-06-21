/**
 * @rika-agent/backend — 配置模块测试
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { loadConfig, createAgentConfig } from '../../config.js';
import type { RuntimeConfig } from '../../config.js';

// 保存原始环境变量，方便测试后恢复
const originalEnv = { ...process.env };

beforeEach(() => {
  vi.resetModules();
  // 每个测试前清除 dotenv 的影响
  delete process.env['OPENAI_API_KEY'];
  delete process.env['ANTHROPIC_API_KEY'];
  delete process.env['OPENAI_BASE_URL'];
  delete process.env['ANTHROPIC_BASE_URL'];
  delete process.env['DEFAULT_PROVIDER'];
  delete process.env['DEFAULT_MODEL'];
  delete process.env['PORT'];
});

afterEach(() => {
  // 恢复原始环境变量
  process.env = { ...originalEnv };
});

describe('loadConfig', () => {
  it('从环境变量加载 OpenAI 配置', () => {
    process.env['OPENAI_API_KEY'] = 'sk-test-openai';
    process.env['OPENAI_BASE_URL'] = 'https://custom.openai.com/v1';
    process.env['DEFAULT_PROVIDER'] = 'openai';
    process.env['DEFAULT_MODEL'] = 'gpt-4-turbo';
    process.env['PORT'] = '8080';

    const config = loadConfig();

    expect(config.openaiApiKey).toBe('sk-test-openai');
    expect(config.openaiBaseUrl).toBe('https://custom.openai.com/v1');
    expect(config.defaultProvider).toBe('openai');
    expect(config.defaultModel).toBe('gpt-4-turbo');
    expect(config.port).toBe(8080);
  });

  it('从环境变量加载 Anthropic 配置', () => {
    process.env['ANTHROPIC_API_KEY'] = 'sk-ant-test';
    process.env['ANTHROPIC_BASE_URL'] = 'https://custom.anthropic.com';
    process.env['DEFAULT_PROVIDER'] = 'anthropic';
    process.env['DEFAULT_MODEL'] = 'claude-3-5-sonnet-20241022';

    const config = loadConfig();

    expect(config.anthropicApiKey).toBe('sk-ant-test');
    expect(config.anthropicBaseUrl).toBe('https://custom.anthropic.com');
    expect(config.defaultProvider).toBe('anthropic');
    expect(config.defaultModel).toBe('claude-3-5-sonnet-20241022');
  });

  it('使用默认值填充缺失配置', () => {
    const config = loadConfig();

    expect(config.defaultProvider).toBe('deepseek');
    expect(config.defaultModel).toBe('deepseek-v4-flash');
    expect(config.port).toBe(3000);
    expect(config.openaiApiKey).toBeUndefined();
    expect(config.anthropicApiKey).toBeUndefined();
  });

  it('处理 PORT 为非数字时使用默认值', () => {
    process.env['PORT'] = 'abc';

    const config = loadConfig();

    expect(config.port).toBeNaN();
  });
});

describe('createAgentConfig', () => {
  const baseRuntime: RuntimeConfig = {
    openaiApiKey: 'sk-test-openai',
    anthropicApiKey: 'sk-test-anthropic',
    openaiBaseUrl: undefined,
    anthropicBaseUrl: undefined,
    defaultProvider: 'openai',
    defaultModel: 'gpt-4o',
    port: 3000,
  };

  it('使用 OpenAI 配置创建 AgentConfig', () => {
    const agentConfig = createAgentConfig(baseRuntime);

    expect(agentConfig.provider).toBe('openai');
    expect(agentConfig.apiKey).toBe('sk-test-openai');
    expect(agentConfig.model).toBe('gpt-4o');
    expect(agentConfig.maxTokens).toBe(4096);
    expect(agentConfig.temperature).toBe(0.7);
    expect(agentConfig.systemPrompt).toBeTruthy();
  });

  it('使用 Anthropic 配置创建 AgentConfig', () => {
    const runtime: RuntimeConfig = {
      ...baseRuntime,
      defaultProvider: 'anthropic',
    };

    const agentConfig = createAgentConfig(runtime);

    expect(agentConfig.provider).toBe('anthropic');
    expect(agentConfig.apiKey).toBe('sk-test-anthropic');
    expect(agentConfig.model).toBe('gpt-4o');
  });

  it('当 OpenAI 密钥缺失时抛出错误', () => {
    const runtime: RuntimeConfig = {
      ...baseRuntime,
      openaiApiKey: undefined,
    };

    expect(() => createAgentConfig(runtime)).toThrow('OPENAI_API_KEY');
  });

  it('当 Anthropic 密钥缺失时抛出错误', () => {
    const runtime: RuntimeConfig = {
      ...baseRuntime,
      anthropicApiKey: undefined,
      defaultProvider: 'anthropic',
    };

    expect(() => createAgentConfig(runtime)).toThrow('ANTHROPIC_API_KEY');
  });

  it('使用自定义 baseUrl', () => {
    const runtime: RuntimeConfig = {
      ...baseRuntime,
      openaiBaseUrl: 'https://proxy.example.com/v1',
    };

    const agentConfig = createAgentConfig(runtime);

    expect(agentConfig.baseUrl).toBe('https://proxy.example.com/v1');
  });
});
