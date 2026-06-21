import type { Tool } from '@rika-agent/shared';
import { createBashTool } from './bash.js';
import { createGlobTool } from './glob.js';
import { createGrepTool } from './grep.js';
import { createReadTool } from './read.js';
import { createSubAgentTool } from './subagent.js';
import { createThinkTool } from './think.js';
import { createWebFetchTool } from './web-fetch.js';
import { createWriteTool } from './write.js';

export function getDefaultTools(): Tool[] {
  return [
    createBashTool(),
    createReadTool(),
    createWriteTool(),
    createGlobTool(),
    createGrepTool(),
    createWebFetchTool(),
    createThinkTool(),
    createSubAgentTool(),
  ];
}
