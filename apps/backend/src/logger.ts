export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const level = (process.env['LOG_LEVEL'] ?? 'info') as LogLevel;

function shouldLog(lvl: LogLevel): boolean {
  return LEVELS[lvl] >= (LEVELS[level] ?? 1);
}

export const logger = {
  debug: (...args: unknown[]) => shouldLog('debug') && console.debug('[debug]', ...args),
  info: (...args: unknown[]) => shouldLog('info') && console.info('[info]', ...args),
  warn: (...args: unknown[]) => shouldLog('warn') && console.warn('[warn]', ...args),
  error: (...args: unknown[]) => shouldLog('error') && console.error('[error]', ...args),
};
