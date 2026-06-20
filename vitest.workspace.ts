import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  'packages/shared',
  'packages/agent-engine',
  'packages/tool-system',
  'packages/permission-engine',
  'packages/mcp-client',
  'packages/skill-system',
  'apps/backend',
]);
