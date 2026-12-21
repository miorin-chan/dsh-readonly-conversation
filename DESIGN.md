# dsh-readonly-conversation 设计

本文记录 `@miorin/dsh-readonly-conversation` 的定位、共享边界与不变量。
它为在 DeepSeek Harness 客户端内以只读方式展示原生 `[data-conversation-content]` 对话视图的插件（当前包括
「查看归档会话」与「会话提炼」预览）提供同一套原生捕获阶段守卫与互补限域样式。

## 要解决的问题

多个插件需要复用 DSH 原生聊天渲染器来展示只读会话，但既要放行正文阅读、复制、问答复制、
计划卡片、交付物预览、左侧回合导航和待办面板折叠，又要拦截写入与第三方未知控件，
还要在第三方 HOC/工厂插件包裹原生内容时正确把 DOM 归属还给宿主（`HOST_REENTRY`）。

此前「查看归档会话」和「会话提炼」各自维护一套高度相似的控件白名单、第三方锚点判定和 `@scope` CSS。
两份拷贝很快发生漂移：归档查看器漏放行了问答复制和待办面板折叠，会话提炼则漏拦了内置计划任务与时间线插件，
并改用 React 合成事件而非原生 `document` 捕获阶段，且快捷键规则与输入区处理也逐步分叉。

## 定位与边界

| 提供 | 不提供 |
| --- | --- |
| DSH 0.3.0-rc.4 对话区只读 DOM 契约常量（`NATIVE_OWNER`、`HOST_REENTRY`、`CONTROL_SELECTOR`、`BLOCKED_TRANSCRIPT_PLUGINS`、`BASE_READING_CONTROLS` 与可选预设片段） | 原生标题栏、右侧边栏、终端快捷键或侧栏标签清理 |
| `createReadonlyConversationGuard(options)`：同源产出 `allowed`、`handleEvent`、`css(rootSelector)` 与 `mountDocument` | `ARCHIVE_SAFE` 等跨插件服务契约（仍由 `@miorin/dsh-session-list/archive` 拥有） |
| 面向真实持久化归档（`composer: 'resident'`、`allowBranch: true`、`safeAttr`、`readonlyViews`）与临时预览（`composer: 'hidden'`、无 `safeAttr`、`allowBranch: false`）的声明式参数化 | 舞台级全屏覆盖层、缩放动效或 `Escape` 弹层仲裁 |

## 核心不变量

- **JS 与 CSS 互为严格补集**：`allowed()`、`handleEvent()` 与 `css(rootSelector)` 由同一个守卫实例派生。
  凡是 JS 放行的控件在视觉与交互上保持原样；凡是 JS 拦截的控件一律施加 `interactivity: inert`，
  按钮降透明度（在 `resident` 模式下排除原生 `[data-composer-seat] *`），且 `[data-clock]` 内被拒按钮隐藏。
- **宿主重入边界双端一致**：
  JS 的 `inThirdPartyPlugin()` 与 CSS 的 `@scope (${root} ${pluginAnchor}) to (${HOST_REENTRY})` 共用同一对选择器，
  确保被第三方框架插件包裹的 `TurnNavigator` 与原生阅读控件不被误伤，
  而包裹层自身按钮及重入内部再嵌套的第三方插件继续受限。
- **内置写入插件优先于安全标记**：`blockedPlugins`（默认屏蔽内置计划任务与时间线插件）在 `allowed()`、
  `inLiveScope()` 与 `css()` 中均优先于 `safeAttr` 与 `readonlyViews`。
- **安全属性按场景隔离**：`safeAttr` 可选参数化，不合并为全局属性。
  归档查看器传入 `data-archive-safe` 放行引用、提炼、版本工作台等归档安全操作；纯内存临时预览省略 `safeAttr`，
  避免在临时会话里放行引用或派生到新会话的第三方控件。
- **原生 `document` 捕获阶段**：统一拦截 14 类 `CONVERSATION_EVENTS`，早于 React 19 `#root` 捕获与后代原生捕获；
  仅在只读会话活跃时挂载，普通会话零 DOM 监听开销。
- **零外部依赖、构建期内联**：`src/` 与编译产物 `dist/` 不依赖 `react`、`@deepseek-ai/*` 或 `node:*`。

## 成功标准

| 场景 | 可观察结果 |
| --- | --- |
| 基线阅读一致 | 两个消费方共用同一套 `BASE_READING_CONTROLS`，正文复制、问答复制、计划卡片、交付物、回合导航与待办折叠在归档与提炼预览均可用。 |
| 策略隔离 | `allowBranch: false` 与省略 `safeAttr` 时，Fork 与带 `data-archive-safe` 的第三方控件均被拦截并隐藏，且生成的 CSS 不含空 `:not()`。 |
| 重入边界与内置黑名单 | 第三方 HOC 包裹内的原生阅读控件可点，HOC 自身与重入内嵌套的第三方按钮被拦截；内置计划任务与时间线插件即便带 `safeAttr` 仍被拦截。 |
| 文档捕获与零残留 | `mountDocument` 按 `capture: true` 挂接全部 14 类事件并在清理时悉数卸除；无 DOM 环境下安全空操作。 |
| 类型纯净 | `dist/index.d.ts` 不泄漏 `@deepseek-ai/*`、`react` 或 Node 声明。 |
