import { describe, expect, it } from 'vitest';
import { createMockMessage, createMockTool, createToolCall } from '../test-utils.js';

describe('createMockTool', () => {
  it('should create a tool with default values', () => {
    const tool = createMockTool();
    expect(tool.name).toBe('mock_tool');
    expect(tool.description).toBe('Mock tool for testing');
    expect(tool.isReadOnly).toBe(true);
    expect(tool.isConcurrencySafe).toBe(true);
  });

  it('should merge overrides', () => {
    const tool = createMockTool({ name: 'custom_tool', isReadOnly: false });
    expect(tool.name).toBe('custom_tool');
    expect(tool.isReadOnly).toBe(false);
    expect(tool.isConcurrencySafe).toBe(true);
  });
});

describe('createMockMessage', () => {
  it('should create a message with default values', () => {
    const msg = createMockMessage();
    expect(msg.id).toBe('msg_1');
    expect(msg.role).toBe('user');
    expect(msg.content).toBe('test message');
  });

  it('should merge overrides', () => {
    const msg = createMockMessage({ role: 'assistant', content: 'reply' });
    expect(msg.role).toBe('assistant');
    expect(msg.content).toBe('reply');
  });
});

describe('createToolCall', () => {
  it('should create a tool call with default values', () => {
    const call = createToolCall();
    expect(call.id).toBe('call_1');
    expect(call.name).toBe('test_tool');
    expect(call.input).toEqual({});
  });

  it('should merge overrides', () => {
    const call = createToolCall({ name: 'other_tool', input: { foo: 'bar' } });
    expect(call.name).toBe('other_tool');
    expect(call.input).toEqual({ foo: 'bar' });
  });
});
