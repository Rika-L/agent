import type { AgentSettings } from './hooks/useAgent.js';

export interface CommandContext {
  settings: AgentSettings;
  updateSettings: (s: Partial<AgentSettings>) => void;
  clearMessages: () => void;
  setMode: (m: 'chat' | 'settings') => void;
  exit: () => void;
  setError: (msg: string) => void;
  sessions?: {
    list: () => string;
    create: () => void;
    switchTo: (id: string) => void;
  };
  renameSession?: (title: string) => void;
  context?: {
    title: string;
    messageCount: number;
    tokenUsage: { input: number; output: number };
    provider: string;
    model: string;
    sessionId: string;
    lastMessage?: string;
  };
  git?: {
    status: () => string;
    diff: () => string;
    log: (n?: number) => string;
  };
  mcp?: {
    list: () => string;
  };
  profiles?: {
    save: (name: string) => void;
    load: (name: string) => void;
    list: () => string;
    delete: (name: string) => void;
  };
}

export interface CommandSpec {
  name: string;
  aliases: string[];
  description: string;
  usage: string;
  run: (args: string[], ctx: CommandContext) => void;
}

export const COMMANDS: CommandSpec[] = [
  {
    name: 'help',
    aliases: ['h'],
    description: '显示所有可用命令',
    usage: '/help',
    run: (_args, ctx) => {
      const groups = new Map<string, CommandSpec[]>([
        ['会话', []],
        ['模型', []],
        ['Git', []],
        ['系统', []],
      ]);
      for (const cmd of COMMANDS) {
        if (cmd.name === 'help') continue;
        let key: string;
        if (['sessions', 'session', 'rename', 'clear', 'context', 'history', 'search'].includes(cmd.name)) key = '会话';
        else if (['model', 'provider', 'key', 'reasoning'].includes(cmd.name)) key = '模型';
        else if (['status', 'diff', 'log'].includes(cmd.name)) key = 'Git';
        else key = '系统';
        groups.get(key)!.push(cmd);
      }
      const lines: string[] = [];
      for (const [group, cmds] of groups) {
        lines.push(`── ${group} ──`);
        for (const c of cmds) {
          const aliases = c.aliases.length ? ` (${c.aliases.map((a) => `/${a}`).join(', ')})` : '';
          lines.push(`  /${c.name}${aliases}  ${c.description}`);
        }
      }
      ctx.setError(lines.join('\n'));
    },
  },
  {
    name: 'settings',
    aliases: [],
    description: '打开设置面板',
    usage: '/settings',
    run: (_args, ctx) => ctx.setMode('settings'),
  },
  {
    name: 'model',
    aliases: [],
    description: '切换模型，如 /model deepseek-v4-flash',
    usage: '/model <模型名>',
    run: (args, ctx) => {
      if (!args[0]) {
        ctx.setError(`当前模型: ${ctx.settings.model}`);
        return;
      }
      ctx.updateSettings({ model: args[0] });
      ctx.setError(`✓ 模型已切换为: ${args[0]}`);
    },
  },
  {
    name: 'provider',
    aliases: [],
    description: '切换 AI 提供商，如 /provider deepseek',
    usage: '/provider <提供商名>',
    run: (args, ctx) => {
      if (!args[0]) {
        ctx.setError(`当前提供商: ${ctx.settings.provider}`);
        return;
      }
      ctx.updateSettings({ provider: args[0] });
      ctx.setError(`✓ 提供商已切换为: ${args[0]}`);
    },
  },
  {
    name: 'key',
    aliases: [],
    description: '设置 API 密钥',
    usage: '/key <API密钥>',
    run: (args, ctx) => {
      if (!args[0]) {
        ctx.setError('请指定 API 密钥');
        return;
      }
      ctx.updateSettings({ apiKey: args[0] });
      ctx.setError('✓ API 密钥已设置');
    },
  },
  {
    name: 'reasoning',
    aliases: [],
    description: '设置推理深度 (0-4): 关闭/低/中/高/深度思考',
    usage: '/reasoning <0-4>',
    run: (args, ctx) => {
      const labels = ['关闭', '低', '中', '高', '深度思考'];
      if (!args[0]) {
        const current = ctx.settings.reasoningDepth ?? 0;
        ctx.setError(`当前推理深度: ${current} (${labels[current]})`);
        return;
      }
      const n = Number.parseInt(args[0], 10);
      if (Number.isNaN(n) || n < 0 || n > 4) {
        ctx.setError('推理深度需为 0-4: 0=关闭 1=低 2=中 3=高 4=深度思考');
        return;
      }
      ctx.updateSettings({ reasoningDepth: n });
      ctx.setError(`✓ 推理深度已设为: ${n} (${labels[n]})`);
    },
  },
  {
    name: 'search',
    aliases: ['find'],
    description: '搜索当前会话消息内容',
    usage: '/search <关键词>',
    run: (args, ctx) => {
      if (!args[0]) {
        ctx.setError('请指定搜索关键词');
        return;
      }
      if (!ctx.context) {
        ctx.setError('搜索不可用');
        return;
      }
      ctx.setError(`搜索功能需要后端支持。关键词: ${args.join(' ')}`);
    },
  },
  {
    name: 'clear',
    aliases: [],
    description: '清空当前对话',
    usage: '/clear',
    run: (_args, ctx) => ctx.clearMessages(),
  },
  {
    name: 'sessions',
    aliases: ['ls'],
    description: '列出所有会话',
    usage: '/sessions',
    run: (_args, ctx) => {
      if (!ctx.sessions) {
        ctx.setError('会话管理不可用');
        return;
      }
      ctx.setError(ctx.sessions.list());
    },
  },
  {
    name: 'history',
    aliases: ['hist'],
    description: '浏览历史会话列表',
    usage: '/history',
    run: (_args, ctx) => {
      if (!ctx.sessions) {
        ctx.setError('会话管理不可用');
        return;
      }
      ctx.setError(ctx.sessions.list());
    },
  },
  {
    name: 'session',
    aliases: [],
    description: '查看当前会话信息，或新建/切换会话',
    usage: '/session | /session new | /session <id>',
    run: (args, ctx) => {
      if (!args[0]) {
        if (!ctx.context) {
          ctx.setError('会话信息不可用');
          return;
        }
        const c = ctx.context;
        ctx.setError(
          `📋 当前会话: ${c.title} (${c.sessionId})\n📝 ${c.messageCount} 条消息\n⚡ ${c.tokenUsage.input}→${c.tokenUsage.output}\n🔤 ${c.provider} · 🤖 ${c.model}`,
        );
        return;
      }
      if (!ctx.sessions) {
        ctx.setError('会话管理不可用');
        return;
      }
      if (args[0] === 'new') {
        ctx.sessions.create();
        ctx.setError('✓ 已创建新会话');
        return;
      }
      ctx.sessions.switchTo(args[0]);
      ctx.setError(`✓ 已切换到会话: ${args[0]}`);
    },
  },
  {
    name: 'rename',
    aliases: ['rn'],
    description: '重命名当前会话',
    usage: '/rename <新名称>',
    run: (args, ctx) => {
      if (!args[0]) {
        ctx.setError('请指定新名称');
        return;
      }
      if (!ctx.renameSession) {
        ctx.setError('重命名不可用');
        return;
      }
      ctx.renameSession(args.join(' '));
      ctx.setError(`✓ 已重命名为: ${args.join(' ')}`);
    },
  },
  {
    name: 'mcp',
    aliases: [],
    description: '管理 MCP 服务器',
    usage: '/mcp list',
    run: (args, ctx) => {
      if (args[0] === 'list') {
        if (!ctx.mcp) {
          ctx.setError('MCP 不可用');
          return;
        }
        ctx.setError(ctx.mcp.list());
        return;
      }
      ctx.setError('用法: /mcp list');
    },
  },
  {
    name: 'context',
    aliases: ['info'],
    description: '查看当前会话上下文信息',
    usage: '/context',
    run: (_args, ctx) => {
      if (!ctx.context) {
        ctx.setError('上下文信息不可用');
        return;
      }
      const c = ctx.context;
      ctx.setError(
        [
          `会话: ${c.title} (${c.sessionId})`,
          `消息数: ${c.messageCount}`,
          `Token: ${c.tokenUsage.input} in / ${c.tokenUsage.output} out`,
          `提供商: ${c.provider}`,
          `模型: ${c.model}`,
        ].join('\n'),
      );
    },
  },
  {
    name: 'status',
    aliases: ['st'],
    description: '显示 Git 工作区状态',
    usage: '/status',
    run: (_args, ctx) => {
      if (!ctx.git) {
        ctx.setError('Git 不可用');
        return;
      }
      ctx.setError(ctx.git.status());
    },
  },
  {
    name: 'diff',
    aliases: [],
    description: '显示 Git 未暂存的变更',
    usage: '/diff',
    run: (_args, ctx) => {
      if (!ctx.git) {
        ctx.setError('Git 不可用');
        return;
      }
      ctx.setError(ctx.git.diff());
    },
  },
  {
    name: 'log',
    aliases: [],
    description: '显示 Git 提交历史 (默认 10 条)',
    usage: '/log [条数]',
    run: (args, ctx) => {
      if (!ctx.git) {
        ctx.setError('Git 不可用');
        return;
      }
      const n = Number.parseInt(args[0] ?? '', 10) || 10;
      ctx.setError(ctx.git.log(n));
    },
  },
  {
    name: 'profile',
    aliases: ['prof'],
    description: '管理配置方案: save <名> / load <名> / list / delete <名>',
    usage: '/profile save|load|list|delete [名称]',
    run: (args, ctx) => {
      if (!ctx.profiles) {
        ctx.setError('配置管理不可用');
        return;
      }
      const cmd = args[0];
      const name = args.slice(1).join(' ');
      if (cmd === 'save') {
        if (!name) {
          ctx.setError('请指定方案名称');
          return;
        }
        ctx.profiles.save(name);
        ctx.setError(`✓ 方案已保存: ${name}`);
      } else if (cmd === 'load') {
        if (!name) {
          ctx.setError('请指定方案名称');
          return;
        }
        ctx.profiles.load(name);
        ctx.setError(`✓ 方案已加载: ${name}`);
      } else if (cmd === 'list' || !cmd) {
        ctx.setError(ctx.profiles.list());
      } else if (cmd === 'delete') {
        if (!name) {
          ctx.setError('请指定方案名称');
          return;
        }
        ctx.profiles.delete(name);
        ctx.setError(`✓ 方案已删除: ${name}`);
      } else {
        ctx.setError('用法: /profile save|load|list|delete [名称]');
      }
    },
  },
  {
    name: 'retry',
    aliases: ['r'],
    description: '重新执行上一条消息',
    usage: '/retry',
    run: (_args, ctx) => {
      if (!ctx.context?.lastMessage) { ctx.setError('没有可重试的消息'); return; }
      ctx.setError('重试功能需要客户端支持。请重新输入上一条消息。');
    },
  },
  {
    name: 'exit',
    aliases: ['quit'],
    description: '退出 rika-agent',
    usage: '/exit',
    run: (_args, ctx) => ctx.exit(),
  },
];

export function executeCommand(text: string, ctx: CommandContext): boolean {
  if (!text.startsWith('/')) return false;

  const parts = text.slice(1).trim().split(/\s+/);
  const cmdName = parts[0]?.toLowerCase() ?? '';
  const args = parts.slice(1);

  const cmd = COMMANDS.find((c) => c.name === cmdName || c.aliases.includes(cmdName));
  if (!cmd) {
    ctx.setError(`未知命令: /${cmdName}。输入 /help 查看可用命令`);
    return true;
  }

  cmd.run(args, ctx);
  return true;
}
