/**
 * 扩展 fs/promises 类型以包含 Node 22+ 的 glob API。
 * @types/node@20 尚未包含此类型，但运行时 (Node 26) 已支持。
 */

declare module 'fs/promises' {
  export function glob(
    pattern: string,
    options?: { cwd?: string },
  ): AsyncIterable<string>;
}
