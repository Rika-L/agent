import type { Tool, ToolRegistration } from '@rika-agent/shared';

export interface ToolRegistry {
  register(tool: Tool, source: ToolRegistration['source']): void;
  unregister(name: string): void;
  get(name: string): Tool | undefined;
  getAll(): Tool[];
  getEnabled(): Tool[];
}

export function createRegistry(): ToolRegistry {
  const tools = new Map<string, ToolRegistration>();

  return {
    register(tool: Tool, source: ToolRegistration['source']) {
      tools.set(tool.name, { tool, source, enabled: true });
    },

    unregister(name: string) {
      tools.delete(name);
    },

    get(name: string): Tool | undefined {
      return tools.get(name)?.tool;
    },

    getAll(): Tool[] {
      return Array.from(tools.values()).map((r) => r.tool);
    },

    getEnabled(): Tool[] {
      return Array.from(tools.values())
        .filter((r) => r.enabled)
        .map((r) => r.tool);
    },
  };
}
