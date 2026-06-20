import type {
  AgentConfig,
  AgentState,
  AgentEvent,
  AgentTerminal,
  Tool,
} from '@rika-agent/shared';

export interface AgentParams {
  config: AgentConfig;
  tools: Tool[];
  initialMessages?: import('@rika-agent/shared').Message[];
  signal?: AbortSignal;
}

export interface AgentLoop {
  generator: AsyncGenerator<AgentEvent, AgentTerminal, void>;
  state: AgentState;
}
