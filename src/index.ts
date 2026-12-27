/**
 * Shared read-only conversation DOM guard and complementary scoped CSS
 * for DeepSeek Harness client plugins.
 *
 * Derives capture-phase event handling and scoped inert/hiding CSS from one
 * configuration so allowed controls stay the exact complement of disarmed
 * controls, including across third-party HOC/factory host re-entry boundaries.
 *
 * @module @miorin/dsh-readonly-conversation
 */

/** DSH slot anchors name the package that rendered their content; host packages share this prefix. */
export const NATIVE_OWNER = '@deepseek-ai/'

/** Host HOC/factory child re-entry returning DOM ownership from a wrapping third-party plugin back to DSH. */
export const HOST_REENTRY =
  `:is([data-slot-children], [data-slot-factory-children])[data-plugin^="${NATIVE_OWNER}"]`

/** Interactive controls evaluated by both capture-phase JS guards and CSS inert/dimming rules. */
export const CONTROL_SELECTOR =
  'button, [role="button"], a, [role="link"], [aria-haspopup], input, textarea, select, [contenteditable="true"], summary'

/** Built-in DSH transcript/dock plugins whose session-mutating actions stay blocked even if marked safe. */
export const BLOCKED_TRANSCRIPT_PLUGINS = [
  '[data-plugin="@deepseek-ai/dsh-client-ui-schedule"]',
  '[data-plugin="@deepseek-ai/dsh-timeline"]',
] as const

/** Built-in read-only conversation views whose internal controls and filter inputs stay live. */
export const READONLY_VIEW_PLUGINS = [
  '[data-plugin="@deepseek-ai/dsh-client-ui-trajectory"]',
  '[data-plugin="@deepseek-ai/dsh-experimental-client-ui-stats"]',
] as const

/** Native composer-bar stat triggers (session totals and context usage dialogs). */
export const COMPOSER_STAT_CONTROLS = [
  '[data-composer-stat] > button[aria-haspopup="dialog"]',
  '[data-composer-dock] > span > button[aria-haspopup="dialog"]',
] as const

/** Native SessionPanel read-only controls (fold/inspect rows, subagent aside, project folder menu). */
export const SESSION_PANEL_CONTROLS = [
  '[data-session-panel] [data-section-collapse]',
  '[data-session-panel] [data-activity-row]',
  '[data-session-panel] [data-activity-fold]',
  '[data-session-panel] [data-subagent-open-aside]',
  '[data-session-panel] [data-session-panel-project] button',
] as const

/**
 * Core DSH 0.3.0-rc.4 pure-reading controls shared by every read-only conversation surface.
 * Message-row `[data-clock]` Copy/Branch is prepended according to `allowBranch`.
 */
export const BASE_READING_CONTROLS = [
  '[data-clock="end"] > span > span > button[aria-haspopup="dialog"]',
  '[data-question-reply] button',
  '[data-text-interaction-source] :is(a[href], button)',
  '[data-markdown-variant] :is(a[href], button)',
  'button[data-compaction-seq]',
  '[data-message-attachments] button',
  '[data-code-block-banner] button',
  '[data-changed-files] button',
  '[data-presented-file] button',
  '[data-presented-files-row] button',
  'button[data-plan-card]',
  '[data-chat-history] > button',
  'nav button[data-index]',
  '[data-conversation-overscroll] + div > button:only-child',
  '[data-chat-following-tail] > div + div > button:only-child',
  'button[data-turn-process]',
  'button[data-process-activity]',
  '[data-disclosure-row][aria-expanded]',
  '[data-disclosure-row] > button[aria-expanded]',
  '[data-testid="todo-panel"] :is(button, [role="button"])',
  'summary',
] as const

/** Capture-phase DOM events guarded on every read-only conversation surface. */
export const CONVERSATION_EVENTS = [
  'pointerdown', 'mousedown', 'click', 'dblclick', 'auxclick', 'contextmenu',
  'keydown', 'beforeinput', 'paste', 'cut', 'dragenter', 'dragover', 'drop', 'submit',
] as const

const BLOCKED_PLUGINS_SELECTOR = BLOCKED_TRANSCRIPT_PLUGINS.join(', ')
const WIDTH_HANDLE = '[data-width-handle]'
const BUTTON_SELECTOR = 'button, [role="button"]'
const SAFE_ATTR_RE = /^[A-Za-z][A-Za-z0-9_-]*$/
const ACTIVATION_KEYS = new Set(['Enter', ' ', 'ContextMenu'])
const NAVIGATION_KEYS = new Set([
  'Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', 'Shift',
])
const BLOCKED_MODIFIED_KEYS = new Set(['v', 'x', 'z', 'y', 'enter', 'backspace', 'delete'])

export type ComposerMode = 'resident' | 'hidden'

export interface ReadonlyConversationGuardOptions {
  /** Owning plugin package name exempted from the third-party plugin anchor rule. */
  readonly selfPlugin: string
  /** Optional HTML data attribute letting a third-party subtree opt in (e.g. `data-archive-safe`). */
  readonly safeAttr?: string
  /** Allow native Branch/Fork in `[data-clock]` alongside Copy. Defaults to `false` (Copy only). */
  readonly allowBranch?: boolean
  /** Keep the native blocked composer seat (`'resident'`, default) or hide composer/tabs (`'hidden'`). */
  readonly composer?: ComposerMode
  /** Additional native reading control selectors beyond {@link BASE_READING_CONTROLS}. */
  readonly extraReadingControls?: readonly string[]
  /** Built-in read-only view plugin selectors whose controls and filter inputs stay live. */
  readonly readonlyViews?: readonly string[]
  /** Non-control ancestor selectors allowed to open their native context menu. */
  readonly contextMenuTargets?: readonly string[]
}

export interface ReadonlyConversationSelectors {
  readonly selfPlugin: string
  readonly safe: string | null
  readonly pluginAnchor: string
  readonly readingControls: string
  readonly readonlyViews: string | null
}

export interface ReadonlyConversationGuard {
  readonly selectors: ReadonlyConversationSelectors
  /** Whether a control element inside `root` may act. */
  allowed(element: Element, root: Element): boolean
  /** Capture-phase DOM event handler for one guarded conversation container `root`. */
  handleEvent(event: Event, root: Element): void
  /** Generate CSS scoped to `rootSelector` (or a selector list) that is the exact complement of {@link allowed}. */
  css(rootSelector: string | readonly string[]): string
  /** Mount capture-phase listeners on `doc` while `rootSelector` matches; returns a cleanup function. */
  mountDocument(
    rootSelector: string | (() => string | null),
    doc?: Pick<Document, 'addEventListener' | 'removeEventListener'>,
  ): () => void
}

const escapeAttr = (value: string): string => value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')
const notClause = (items: readonly string[]): string => (items.length > 0 ? `:not(${items.join(', ')})` : '')
const joinNonEmpty = (items?: readonly string[]): string | null => {
  const list = items?.map(s => s.trim()).filter(Boolean)
  return list && list.length > 0 ? list.join(', ') : null
}

function formatRoot(rootSelector: string | readonly string[]): string {
  const list = (typeof rootSelector === 'string' ? [rootSelector] : rootSelector).map(s => s.trim()).filter(Boolean)
  if (list.length === 0) throw new RangeError('rootSelector must be non-empty')
  return list.length === 1 ? list[0]! : `:is(${list.join(', ')})`
}

function elementOf(target: EventTarget | null): Element | null {
  return typeof (target as Partial<Element> | null)?.closest === 'function' ? target as Element : null
}

function closestInside(element: Element, selector: string, root: Element): Element | null {
  const hit = element.closest(selector)
  return hit !== null && root.contains(hit) ? hit : null
}

function block(event: Event): void {
  event.preventDefault()
  event.stopPropagation()
}

/** Create a read-only conversation guard whose capture-phase event handling and scoped CSS stay exact complements. */
export function createReadonlyConversationGuard(
  options: ReadonlyConversationGuardOptions,
): ReadonlyConversationGuard {
  const selfPlugin = options.selfPlugin.trim()
  if (selfPlugin === '') throw new RangeError('selfPlugin must be a non-empty package name')

  if (options.safeAttr !== undefined && !SAFE_ATTR_RE.test(options.safeAttr)) {
    throw new RangeError(`safeAttr must be a valid HTML attribute name: ${options.safeAttr}`)
  }
  const safe = options.safeAttr === undefined ? null : `[${options.safeAttr}]`
  const vouched = safe === null ? null : `${safe}, ${safe} *`
  const composer: ComposerMode = options.composer ?? 'resident'
  const readonlyViews = joinNonEmpty(options.readonlyViews)
  const contextMenuTargets = joinNonEmpty(options.contextMenuTargets)

  const pluginAnchor = `[data-plugin]:not([data-plugin^="${NATIVE_OWNER}"], [data-plugin="${escapeAttr(selfPlugin)}"])`
  const pluginBoundary = `${pluginAnchor}, ${HOST_REENTRY}`
  const readingControls = [
    options.allowBranch ? '[data-clock] > button' : '[data-clock] > button:first-of-type',
    ...BASE_READING_CONTROLS,
    ...(options.extraReadingControls ?? []),
    ...(readonlyViews !== null ? [`:is(${readonlyViews}) :is(${CONTROL_SELECTOR})`] : []),
  ].join(', ')

  const selectors: ReadonlyConversationSelectors = { selfPlugin, safe, pluginAnchor, readingControls, readonlyViews }

  function inThirdPartyPlugin(element: Element, root: Element): boolean {
    const hit = closestInside(element, pluginBoundary, root)
    return hit !== null && hit.matches(pluginAnchor)
  }

  function allowed(element: Element, root: Element): boolean {
    if (!root.contains(element) || closestInside(element, BLOCKED_PLUGINS_SELECTOR, root) !== null) return false
    if (safe !== null && closestInside(element, safe, root) !== null) return true
    if (inThirdPartyPlugin(element, root)) return false
    return element.matches(readingControls)
  }

  function inLiveScope(target: Element, root: Element): boolean {
    if (!root.contains(target) || closestInside(target, BLOCKED_PLUGINS_SELECTOR, root) !== null) return false
    if (safe !== null && closestInside(target, safe, root) !== null) return true
    if (readonlyViews === null) return false
    const view = closestInside(target, readonlyViews, root)
    return view !== null && !inThirdPartyPlugin(target, view)
  }

  function canActivate(target: Element | null, root: Element, allowContext: boolean): boolean {
    if (target === null || !root.contains(target)) return false
    const found = closestInside(target, CONTROL_SELECTOR, root)
    if (found !== null) return allowed(found, root)
    return allowContext && contextMenuTargets !== null && closestInside(target, contextMenuTargets, root) !== null
  }

  function handleEvent(event: Event, root: Element): void {
    const target = elementOf(event.target)
    switch (event.type) {
      case 'pointerdown':
      case 'mousedown':
        if (target !== null && closestInside(target, WIDTH_HANDLE, root) !== null) return
        if (!canActivate(target, root, false)) event.stopPropagation() // Keep native text selection and scrolling.
        return
      case 'click':
      case 'auxclick':
        if (!canActivate(target, root, false)) block(event)
        return
      case 'contextmenu':
        if (!canActivate(target, root, true)) block(event)
        return
      case 'keydown': {
        const keyEvent = event as KeyboardEvent
        if (target !== null && inLiveScope(target, root)) return
        if (keyEvent.metaKey || keyEvent.ctrlKey) {
          if (BLOCKED_MODIFIED_KEYS.has(keyEvent.key.toLowerCase())) block(event)
          return
        }
        if (ACTIVATION_KEYS.has(keyEvent.key) || (keyEvent.key === 'F10' && keyEvent.shiftKey)) {
          if (!canActivate(target, root, keyEvent.key === 'ContextMenu' || keyEvent.key === 'F10')) block(event)
          return
        }
        if (!NAVIGATION_KEYS.has(keyEvent.key)) block(event)
        return
      }
      case 'beforeinput':
      case 'paste':
      case 'cut':
        if (target !== null && inLiveScope(target, root)) return
        block(event)
        return
      default:
        block(event)
    }
  }

  function css(rootSelector: string | readonly string[]): string {
    const scope = formatRoot(rootSelector)
    const vouchedList = vouched !== null ? [vouched] : []
    const seatList = composer === 'resident' ? ['[data-composer-seat] *'] : []
    const readonlyList = readonlyViews !== null ? [`:is(${readonlyViews}) *`] : []

    const disallowed = [
      `${scope} :is(${BLOCKED_PLUGINS_SELECTOR}) :is(${CONTROL_SELECTOR})`,
      `${scope} :is(${CONTROL_SELECTOR}):not(${readingControls})${notClause(vouchedList)}`,
    ].join(', ')

    const hideTargets = [
      `${scope} [data-text-interaction-surface]`,
      ...(composer === 'hidden'
        ? [`${scope} [data-conversation-tabs]`, `${scope} [data-composer-card]`, `${scope} [data-composer-dock]`]
        : []),
      `${scope} [data-slot="conversation.input.dock"] :is(${BLOCKED_PLUGINS_SELECTOR})`,
      `${scope} :is(form, textarea, input:not([type="checkbox"]), [contenteditable="true"])${notClause([
        ...seatList, ...vouchedList, ...readonlyList,
      ])}`,
    ]

    const scopeControlNot = notClause(vouchedList)
    return [
      `${scope} { user-select: text; -webkit-user-select: text }`,
      `${hideTargets.join(',\n')} { display: none !important }`,
      `:is(${disallowed}) { cursor: default; interactivity: inert }`,
      `:is(${disallowed}):is(${BUTTON_SELECTOR})${notClause(seatList)} { opacity: .55 }`,
      `:is(${disallowed}):is([data-clock] *):is(${BUTTON_SELECTOR}) { display: none !important }`,
      `@scope (${scope} ${pluginAnchor}) to (${HOST_REENTRY}) {`,
      `  :is(${CONTROL_SELECTOR})${scopeControlNot} { cursor: default; interactivity: inert }`,
      `  :is(${BUTTON_SELECTOR})${notClause([...seatList, ...vouchedList])} { opacity: .55 }`,
      `  [data-clock] :is(${BUTTON_SELECTOR})${scopeControlNot} { display: none !important }`,
      `}`,
      `${scope} [data-slot="conversation.composer"] > [data-chain-overlay-fallback] { display: contents !important }`,
      `${scope} [data-slot="conversation.composer"] > :not([data-chain-overlay-fallback]) { display: none !important }`,
    ].join('\n')
  }

  function mountDocument(
    rootSelector: string | (() => string | null),
    doc: Pick<Document, 'addEventListener' | 'removeEventListener'> | undefined =
      typeof document === 'undefined' ? undefined : document,
  ): () => void {
    if (typeof doc?.addEventListener !== 'function' || typeof doc.removeEventListener !== 'function') return () => {}
    const onEvent = (event: Event) => {
      const selector = typeof rootSelector === 'function' ? rootSelector() : rootSelector
      if (!selector) return
      const root = elementOf(event.target)?.closest(selector) ?? null
      if (root !== null) handleEvent(event, root)
    }
    for (const type of CONVERSATION_EVENTS) doc.addEventListener(type, onEvent, true)
    return () => {
      for (const type of CONVERSATION_EVENTS) doc.removeEventListener(type, onEvent, true)
    }
  }

  return { selectors, allowed, handleEvent, css, mountDocument }
}
