import type { Tool } from '@rika-agent/shared';

export interface Skill {
  name: string;
  version: string;
  description: string;
  tools: Tool[];
  systemPrompt?: string;
  requiredPermissions?: string[];
  onLoad?(ctx: SkillContext): Promise<void>;
  onUnload?(ctx: SkillContext): Promise<void>;
}

export interface SkillContext {
  skillDir: string;
  registerTool: (tool: Tool) => void;
  unregisterTool: (name: string) => void;
}
