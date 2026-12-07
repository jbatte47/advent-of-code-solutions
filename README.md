# Advent of Code Solutions

An evolving collection of Advent of Code projects, with each year centered on one primary programming language. The Next.js workbench lets you manage datasets, run a year's configured entry point, and reopen persistent attempt records with their input and complete output.

## Start the harness

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The harness binds to loopback because it can execute local commands and store datasets; do not expose it to a network. Year projects live in top-level folders such as [`2026/`](2026/README.md); each has an `advent-{year}.json` configuration and a year-specific README. Attempt records are stored locally under each year's gitignored `runs/` directory.

## Current year

- [2026 — Clojure](2026/README.md)

The harness requires Node.js 20 or newer. Each year's README documents any additional runtime needed to execute its solutions.

## Wizzleby

Wizzleby's always-on identity and teaching behavior live in [`AGENTS.md`](AGENTS.md); the optional [`.agents/skills/wizzleby/SKILL.md`](.agents/skills/wizzleby/SKILL.md) points to it. The local MCP bridge in [`tools/wizzleby-mcp/`](tools/wizzleby-mcp/) exposes `get_advent_context`, `update_advent_context`, `record_advent_star`, and `set_expression`. Context calls include the latest attempt summaries and full records for the three most recent runs. Runtime context and expression state are shared through the ignored `.wizzleby/runtime/` folder. Earned stars are tracked in each year's checked-in `stars.json`.

The bridge is configured for Codex in [`.codex/config.toml`](.codex/config.toml), Claude Code and GitHub Copilot in [`.mcp.json`](.mcp.json), and Google Antigravity in [`.agents/mcp_config.json`](.agents/mcp_config.json). Restart or reload the agent session after installing dependencies or changing MCP configuration. Claude Code may ask you to approve the project server. The expression tool records renderer-ready state; a visual renderer is not connected yet. Tool arguments remain provider-neutral in [`shared/wizzleby-protocol.schema.json`](shared/wizzleby-protocol.schema.json).
