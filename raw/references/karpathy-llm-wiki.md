# Karpathy LLM Wiki

Source: https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f

This document is a preserved copy of Karpathy's LLM Wiki pattern for reference.

## Core Idea

LLM incrementally builds and maintains a persistent wiki — a structured, interlinked collection of markdown files that sits between you and raw sources.

## Three Layers

1. **Raw sources** — immutable collection of source documents
2. **The wiki** — LLM-generated markdown files (summaries, entities, concepts)
3. **The schema** — AGENTS.md/CLAUDE.md telling the LLM how to maintain the wiki

## Operations

- **Ingest**: Drop source → LLM reads → updates wiki (10-15 pages)
- **Query**: Ask question → LLM searches wiki → synthesizes answer
- **Lint**: Health check — contradictions, stale claims, orphans

---

*For the full text, see https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f*
