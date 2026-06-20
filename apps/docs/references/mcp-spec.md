# MCP 协议参考

Model Context Protocol (MCP) 是一个开放协议，实现 LLM 应用与外部数据源和工具的无缝集成。

## 核心架构

MCP 采用 **Client-Host-Server** 架构：

```
Host (LLM 应用)
  ├── Client A ── Stdio ── Server A (本地进程)
  └── Client B ── SSE ──── Server B (远程服务)
```

- **Host**: 发起连接的 LLM 应用（如 Claude Desktop、rika-agent）
- **Client**: 在 Host 内部与 Server 保持 1:1 连接
- **Server**: 提供上下文、工具和提示词的服务

## 协议层

基于 JSON-RPC 2.0 的消息交换：

| 消息类型 | 说明 |
|----------|------|
| Request | 双向，期望响应 |
| Response | 成功的 result 或 error |
| Notification | 单向，无需响应 |

## 能力协商

初始化阶段通过能力协商确定支持的协议特性：

```typescript
interface Capabilities {
  tools?: { listChanged?: boolean };
  resources?: { subscribe?: boolean; listChanged?: boolean };
  prompts?: { listChanged?: boolean };
  sampling?: Record<string, never>;
}
```

## 原语 (Primitives)

| 原语 | Server 提供 | Client 消费 |
|------|-------------|-------------|
| **Tools** | 可执行函数 | Agent 自动选择调用 |
| **Resources** | 结构化数据 | Agent 读取为上下文 |
| **Prompts** | 模板消息 | Agent 使用预定义工作流 |
| **Sampling** | ← 请求 LLM 生成 | Server 发起的请求 |

## 传输层

| 传输方式 | 适用场景 | 实现 |
|----------|---------|------|
| Stdio | 本地子进程 | stdin/stdout JSON-RPC |
| SSE | 远程服务 | Server-Sent Events + HTTP POST |
| Streamable HTTP | 标准 HTTP | 流式 HTTP 响应 |

## 连接生命周期

```
initialize (能力协商)
  → tools/list (枚举工具)
  → tools/call (调用工具)
  → resources/list → resources/read (读取资源)
  → prompts/list → prompts/get (获取提示词)
  → shutdown/disconnect (优雅关闭)
```

## 参考

- [MCP 官方规范](https://spec.modelcontextprotocol.io)
- [MCP GitHub](https://github.com/modelcontextprotocol)
