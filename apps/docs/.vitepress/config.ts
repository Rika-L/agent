import { defineConfig } from 'vitepress';

export default defineConfig({
  title: 'rika-agent',
  description: 'Open-source AI coding assistant — Claude Code alternative',
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'API', link: '/api/agent-engine' },
      { text: 'References', link: '/references/react-loop-spec' },
    ],
    sidebar: [
      {
        text: 'Guide',
        items: [
          { text: 'Getting Started', link: '/guide/getting-started' },
          { text: 'Architecture', link: '/guide/architecture' },
          { text: 'Agent Loop', link: '/guide/agent-loop' },
          { text: 'Tool System', link: '/guide/tool-system' },
          { text: 'Permissions', link: '/guide/permissions' },
          { text: 'MCP Integration', link: '/guide/mcp-integration' },
          { text: 'Skill Development', link: '/guide/skill-development' },
        ],
      },
      {
        text: 'API Reference',
        items: [
          { text: 'Agent Engine', link: '/api/agent-engine' },
          { text: 'Tool System', link: '/api/tool-system' },
          { text: 'MCP Client', link: '/api/mcp-client' },
          { text: 'Permission Engine', link: '/api/permission-engine' },
        ],
      },
      {
        text: 'References',
        items: [
          { text: 'ReAct Loop Spec', link: '/references/react-loop-spec' },
          { text: 'MCP Spec', link: '/references/mcp-spec' },
          { text: 'vs Claude Code', link: '/references/claude-code-compare' },
        ],
      },
      {
        text: 'Changelog',
        link: '/changelog/',
      },
    ],
  },
});
