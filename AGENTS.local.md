# AGENTS.local

Project rules for `@miorin/dsh-readonly-conversation`.
This file supplements [AGENTS.md](AGENTS.md); read that file first.
Where the two conflict, this file wins.

## Scope

- This package is a build-time DOM and CSS library for guarding read-only DSH conversation surfaces, not a DSH plugin.
  Keep it within the scope and invariants recorded in [DESIGN.md](DESIGN.md).
- Keep header guards, right-sidebar guards, shortcut sanitizers, stage Escape arbitration,
  and cross-plugin service contracts in consumer plugins or their domain packages.
  This package owns only `[data-conversation-content]` read-only DOM/CSS guarding.

## Project documentation

- `README.md` is for consumers and prefers English; `README.zh.md` is its Chinese version.
- [DESIGN.md](DESIGN.md) is the product design entry point in Chinese.
- `CHANGELOG.md` records changes for each release.

## Implementation

- Use TypeScript with zero runtime dependencies; never depend on `react`, `@deepseek-ai/*`, or `node:*` in `src/`.
- Published type declarations must not leak `@deepseek-ai/*`, `react`, or Node ambient declarations to consumers.
- Keep JS capture-phase rules and generated CSS rules derived from the same guard configuration
  so allowed controls stay the exact complement of disarmed controls.

## Markdown

- From the workspace root, run `python3 -B tools/reflow/src md <path>` to format edited Markdown.
- Keep the generated `AGENTS.md` byte-for-byte identical to the shared template.
