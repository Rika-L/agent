# Claude Code Architecture References

Key architectural insights from Claude Code's source.

## Core Loop (query.ts)

- Single async generator (~1700 lines)
- All paths flow through it: REPL, SDK, sub-agent, headless
- Yields Message objects, returns Terminal discriminated union

## Tool System

- 42+ built-in tools, each self-contained in own directory
- Unified Tool interface (793 lines) with fail-closed defaults
- Partition-sort: built-in prefix + MCP suffix for prompt cache stability
- 3-layer gating: build flags → env vars → runtime checks

## Permission System

- 7-step pipeline in hasPermissionsToUseToolInner()
- Rules evaluated: deny → ask → allow (first match wins)
- Policy limits are non-bypassable
- Auto mode: speculative 2-stage XML classifier

## State Management

- Two-tier: mutable singleton (~80 fields) + reactive store (~34 lines Zustand)
- Infrastructure state (rare changes) vs UI state (constant changes)

## Sub-agents (Tasks)

- Recursive query() generators with isolated message histories
- State machine: pending → running → completed/failed/killed
- Permission escalation via bubble mode

---

*Sources: claude-code-from-source.com, github.com/openedclaude/claude-reviews-claude*
