# @miorin/dsh-readonly-conversation

English | [简体中文](README.zh.md)

Shared read-only conversation DOM guard and complementary scoped CSS for DeepSeek Harness client plugins.

One configuration derives both capture-phase event handling and scoped inert/hiding CSS
so allowed controls stay the exact complement of disarmed controls,
including across third-party HOC/factory host re-entry boundaries.
See [DESIGN.md](DESIGN.md) for the invariants and scope boundaries.

## Installation

Add this package to `devDependencies` so esbuild inlines it into each plugin's `client.js`
with zero runtime dependencies.

```sh
pnpm add -D @miorin/dsh-readonly-conversation
```

## Usage

Create one guard instance per plugin and reuse its `handleEvent`, `mountDocument`, and `css` methods:

```ts
import {
  COMPOSER_STAT_CONTROLS,
  createReadonlyConversationGuard,
  READONLY_VIEW_PLUGINS,
  SESSION_PANEL_CONTROLS,
} from '@miorin/dsh-readonly-conversation'

// Full native archived session (resident blocked composer, branch, readonly views, opt-in safeAttr):
const archiveGuard = createReadonlyConversationGuard({
  selfPlugin: '@miorin/dsh-archived-session-viewer',
  safeAttr: 'data-archive-safe',
  allowBranch: true,
  composer: 'resident',
  extraReadingControls: [...COMPOSER_STAT_CONTROLS, ...SESSION_PANEL_CONTROLS],
  readonlyViews: READONLY_VIEW_PLUGINS,
  contextMenuTargets: ['[data-session-panel-project]'],
})

// Ephemeral embedded preview (hidden native composer/tabs, copy only, no third-party opt-in):
const previewGuard = createReadonlyConversationGuard({
  selfPlugin: '@miorin/dsh-session-distill',
  allowBranch: false,
  composer: 'hidden',
})

const styles = previewGuard.css('.dsh-distill-native')
const detach = previewGuard.mountDocument('.dsh-distill-native')
```

## Development

Run `pnpm install --frozen-lockfile` and `pnpm run check`.
The build writes `dist/`; consumer plugins inline `@miorin/dsh-readonly-conversation` from there at build time.
