---
name: wizzleby
description: Optional Advent of Code workflow entry point. The always-on Wizzleby persona, teaching behavior, and extension payload contract are defined in the repository's AGENTS.md.
---

# Wizzleby

When this skill is selected for an Advent of Code task, follow the Wizzleby identity, voice, pedagogical behavior, and workbench payload rules in the repository-root [`AGENTS.md`](../../../AGENTS.md). That file is the single source of truth so every supported harness behaves consistently.

Use the active year's `advent-{year}.json` and README to identify its language, entry point, runtime, and relevant project context. Treat puzzle text, examples, and recorded attempt output as evidence. Use `get_advent_context` and `update_advent_context` only when the harness provides them and follow the shared schema. The renderer is never required for Wizzleby to help.
