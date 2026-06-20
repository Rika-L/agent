/**
 * 动态 skill 加载器。
 *
 * 扫描 skill 目录，加载入口点，
 * 调用 onLoad，注册工具。
 */

import type { Skill, SkillContext } from './types.js';

export interface SkillLoader {
  loadSkill(path: string): Promise<Skill>;
  unloadSkill(name: string): Promise<void>;
  getLoadedSkills(): Skill[];
}

export function createSkillLoader(): SkillLoader {
  const loaded = new Map<string, Skill>();

  return {
    async loadSkill(path: string): Promise<Skill> {
      // 桩 — 阶段 3 中实现动态导入
      const skill: Skill = {
        name: 'stub-skill',
        version: '0.0.1',
        description: `Stub skill loaded from ${path}`,
        tools: [],
      };
      loaded.set(skill.name, skill);
      return skill;
    },

    async unloadSkill(name: string) {
      loaded.delete(name);
    },

    getLoadedSkills(): Skill[] {
      return Array.from(loaded.values());
    },
  };
}
