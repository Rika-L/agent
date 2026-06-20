# Phase 1: Foundation — Implementation Plan

> **Status**: Pending Approval | **Estimated**: 2 weeks | **Depends on**: Proposal approval

## Objective

Establish monorepo skeleton, core types, agent loop, Hono backend, and Ink TUI — end-to-end "hello world" agent.

## Parallel Task Graph

```
Wave 1 (Config & Foundation)
├── Task 1.1: Root config files (pnpm-workspace.yaml, turbo.json, tsconfig)
├── Task 1.2: Shared TypeScript config packages (@rika-agent/typescript-config)
└── Task 1.3: @rika-agent/shared types (Agent, Tool, Message, Permission)

Wave 2 (Core Libraries — parallel)
├── Task 2.1: @rika-agent/agent-engine (ReAct loop skeleton)
├── Task 2.2: @rika-agent/tool-system (Registry + Tool interface)
├── Task 2.3: @rika-agent/permission-engine (7-step pipeline)
├── Task 2.4: @rika-agent/mcp-client (JSON-RPC session stub)
└── Task 2.5: @rika-agent/skill-system (Loader stub)

Wave 3 (Applications — parallel)
├── Task 3.1: @rika-agent/backend (Hono server + SSE route)
└── Task 3.2: @rika-agent/cli (Ink TUI skeleton)

Wave 4 (Documentation & Integration)
├── Task 4.1: @rika-agent/docs (VitePress site + architecture docs)
├── Task 4.2: CLI → Backend → Agent end-to-end test
└── Task 4.3: pnpm build full pass
```

## Task Details

### Wave 1 — Foundation

| ID | Task | Category | Skills | Verifier |
|----|------|----------|--------|----------|
| 1.1 | Root config: pnpm-workspace.yaml, turbo.json, .gitignore, .npmrc, root package.json | `quick` | — | `pnpm install` works, `turbo --version` |
| 1.2 | Shared tsconfig: base.json, node.json | `quick` | — | Extended by all packages |
| 1.3 | @rika-agent/shared: Agent, Tool, Message, Permission types | `unspecified-low` | — | `pnpm --filter @rika-agent/shared typecheck` |

### Wave 2 — Core Libraries (parallel)

| ID | Task | Category | Skills | Verifier |
|----|------|----------|--------|----------|
| 2.1 | @rika-agent/agent-engine: AsyncGenerator ReAct loop, context assembly, compression stubs | `deep` | — | Typecheck + unit test |
| 2.2 | @rika-agent/tool-system: Tool interface, Registry, built-in stubs | `deep` | — | Typecheck + unit test |
| 2.3 | @rika-agent/permission-engine: 7-step pipeline, Rule matching, Mode handling | `deep` | — | Permission scenarios |
| 2.4 | @rika-agent/mcp-client: Session, Stdio/SSE transport stubs | `unspecified-low` | — | Typecheck |
| 2.5 | @rika-agent/skill-system: Skill interface, Loader | `unspecified-low` | — | Typecheck |

### Wave 3 — Applications (parallel)

| ID | Task | Category | Skills | Verifier |
|----|------|----------|--------|----------|
| 3.1 | @rika-agent/backend: Hono server, /health, /agent/chat SSE, error middleware | `unspecified-high` | — | `curl localhost:3000/api/v1/health` |
| 3.2 | @rika-agent/cli: Ink App, ChatPanel, InputBar, StatusBar, useAgent hook | `visual-engineering` | `frontend` | `pnpm dev:cli` renders UI |

### Wave 4 — Integration

| ID | Task | Category | Skills | Verifier |
|----|------|----------|--------|----------|
| 4.1 | @rika-agent/docs: VitePress setup, architecture docs, guide pages | `writing` | — | `pnpm dev:docs` serves pages |
| 4.2 | CLI → Backend → Agent end-to-end: send message, receive SSE, render in TUI | `unspecified-high` | — | Full flow trace |
| 4.3 | `pnpm build` full pass, lsp_diagnostics clean across all packages | `quick` | — | Exit code 0 |

## Verification Scenarios

| # | Scenario | Pass Condition |
|---|----------|---------------|
| S1 | `pnpm install` resolves all workspace dependencies | Exit 0, no missing peers |
| S2 | `pnpm build` builds all packages in correct order | Exit 0, dist/ directories exist |
| S3 | `pnpm --filter @rika-agent/backend dev` starts Hono server | `curl :3000/api/v1/health` returns `{"status":"ok"}` |
| S4 | `pnpm dev:cli` renders Ink TUI with ChatPanel | App renders, no crash |
| S5 | POST /api/v1/agent/chat with message returns SSE stream | SSE events received |
| S6 | `pnpm dev:docs` serves VitePress site | Browser loads index page |

## Dependencies

```
1.1 → 1.2 → 1.3 → 2.1, 2.2, 2.3, 2.4, 2.5 → 3.1, 3.2 → 4.1, 4.2, 4.3
```

No cyclic dependencies. All Wave 2 tasks are leaf nodes and run in parallel.
