# ReAct Loop Design Specification

## Pattern

AsyncGenerator-based while-loop with typed terminal states.

## Rationale

- **Natural backpressure**: Generator yields only when consumer calls .next()
- **Clean cancellation**: .return() on generator, AbortSignal for in-flight work
- **Composability**: yield* to delegate to sub-generators
- **Type safety**: Discriminated union for terminal states

## Reference

- Claude Code's query() function
- AI SDK's streamText()
- ReAct: Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models"
