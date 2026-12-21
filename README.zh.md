# @miorin/dsh-readonly-conversation

[English](README.md) | 中文

供 DeepSeek Harness 客户端插件复用的只读对话 DOM 守卫与互补限域样式包。

由同一份配置派生捕获阶段事件拦截与互补 CSS 规则，保证放行控件与视觉降级/隐藏控件严格互补，
并在第三方 HOC/工厂插槽重入宿主内容时保留原生归属。
不变量与边界见 [DESIGN.md](DESIGN.md)。

## 安装

插件将本包列为 `devDependencies`，由 esbuild 在构建期内联进各自的 `client.js`，无任何运行时外部依赖。

```sh
pnpm add -D @miorin/dsh-readonly-conversation
```

## 用法

在插件中按场景创建守卫实例，并复用其 `handleEvent`、`mountDocument` 与 `css`：

```ts
import {
  COMPOSER_STAT_CONTROLS,
  createReadonlyConversationGuard,
  READONLY_VIEW_PLUGINS,
  SESSION_PANEL_CONTROLS,
} from '@miorin/dsh-readonly-conversation'

// 真实归档会话（保留被阻断的原生输入区、允许分支与内置只读视图、按 safeAttr 放行安全插件）：
const archiveGuard = createReadonlyConversationGuard({
  selfPlugin: '@miorin/dsh-archived-session-viewer',
  safeAttr: 'data-archive-safe',
  allowBranch: true,
  composer: 'resident',
  extraReadingControls: [...COMPOSER_STAT_CONTROLS, ...SESSION_PANEL_CONTROLS],
  readonlyViews: READONLY_VIEW_PLUGINS,
  contextMenuTargets: ['[data-session-panel-project]'],
})

// 临时嵌入式预览（隐藏原生输入区与视图标签、仅保留复制、不放行第三方插件）：
const previewGuard = createReadonlyConversationGuard({
  selfPlugin: '@miorin/dsh-session-distill',
  allowBranch: false,
  composer: 'hidden',
})

const styles = previewGuard.css('.dsh-distill-native')
const detach = previewGuard.mountDocument('.dsh-distill-native')
```

## 开发

运行 `pnpm install --frozen-lockfile` 与 `npm run check`。
构建产物写入 `dist/`；消费插件在构建时从该目录内联本包。
