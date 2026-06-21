/**
 * 会话类型
 */

export interface Session {
  id: string;
  title: string;
  messageCount: number;
  tokenUsage: { input: number; output: number };
  createdAt: Date;
}
