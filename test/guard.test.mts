import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import {
  BASE_READING_CONTROLS,
  BLOCKED_TRANSCRIPT_PLUGINS,
  COMPOSER_STAT_CONTROLS,
  CONVERSATION_EVENTS,
  CONTROL_SELECTOR,
  createReadonlyConversationGuard,
  HOST_REENTRY,
  NATIVE_OWNER,
  READONLY_VIEW_PLUGINS,
  SESSION_PANEL_CONTROLS,
  type ReadonlyConversationGuard,
} from '../src/index.ts'

interface StubNode {
  readonly parentElement: StubNode | null
  readonly attrs: Readonly<Record<string, string>>
  matches(selector: string): boolean
  closest(selector: string): StubNode | null
  contains(other: StubNode | null): boolean
}

function makeNode(
  guard: ReadonlyConversationGuard,
  attrs: Record<string, string> = {},
  parent: StubNode | null = null,
  flags: { reading?: boolean; isControl?: boolean; widthHandle?: boolean; projectRow?: boolean; rootSel?: string } = {},
): StubNode {
  const { selectors } = guard
  const el: StubNode = {
    parentElement: parent,
    attrs,
    matches(selector) {
      if (flags.rootSel && selector === flags.rootSel) return true
      if (selectors.safe && selector === selectors.safe) return selectors.safe.slice(1, -1) in attrs
      if (selector === selectors.pluginAnchor) {
        return 'data-plugin' in attrs
          && !attrs['data-plugin']!.startsWith(NATIVE_OWNER)
          && attrs['data-plugin'] !== selectors.selfPlugin
      }
      if (selector === HOST_REENTRY) {
        return ('data-slot-children' in attrs || 'data-slot-factory-children' in attrs)
          && typeof attrs['data-plugin'] === 'string'
          && attrs['data-plugin'].startsWith(NATIVE_OWNER)
      }
      if (selector === `${selectors.pluginAnchor}, ${HOST_REENTRY}`) {
        return el.matches(selectors.pluginAnchor) || el.matches(HOST_REENTRY)
      }
      if (selector === BLOCKED_TRANSCRIPT_PLUGINS.join(', ')) {
        return attrs['data-plugin'] === '@deepseek-ai/dsh-client-ui-schedule'
          || attrs['data-plugin'] === '@deepseek-ai/dsh-timeline'
      }
      if (selectors.readonlyViews && selector === selectors.readonlyViews) {
        return attrs['data-plugin'] === '@deepseek-ai/dsh-client-ui-trajectory'
          || attrs['data-plugin'] === '@deepseek-ai/dsh-experimental-client-ui-stats'
      }
      if (selector === '[data-width-handle]') return Boolean(flags.widthHandle)
      if (selector === '[data-session-panel-project]') return Boolean(flags.projectRow)
      if (selector === selectors.readingControls) return Boolean(flags.reading)
      if (selector === CONTROL_SELECTOR) return Boolean(flags.isControl)
      return false
    },
    closest(selector) {
      for (let at: StubNode | null = el; at !== null; at = at.parentElement) {
        if (at.matches(selector)) return at
      }
      return null
    },
    contains(other) {
      for (let at = other; at !== null; at = at.parentElement) {
        if (at === el) return true
      }
      return false
    },
  }
  return el
}

function dispatch(guard: ReadonlyConversationGuard, root: StubNode, type: string, target: StubNode | null, extra: Record<string, unknown> = {}) {
  const event = {
    type,
    target,
    prevented: false,
    stopped: false,
    ...extra,
    preventDefault() { this.prevented = true },
    stopPropagation() { this.stopped = true },
  }
  guard.handleEvent(event as unknown as Event, root as unknown as Element)
  return event
}

test('rejects empty selfPlugin, invalid safeAttr, and empty rootSelector', () => {
  assert.throws(() => createReadonlyConversationGuard({ selfPlugin: '' }), RangeError)
  assert.throws(() => createReadonlyConversationGuard({ selfPlugin: '   ' }), RangeError)
  assert.throws(() => createReadonlyConversationGuard({ selfPlugin: '@miorin/x', safeAttr: '' }), RangeError)
  assert.throws(() => createReadonlyConversationGuard({ selfPlugin: '@miorin/x', safeAttr: 'bad]attr' }), RangeError)
  assert.throws(() => createReadonlyConversationGuard({ selfPlugin: '@miorin/x', safeAttr: '1invalid' }), RangeError)

  const guard = createReadonlyConversationGuard({ selfPlugin: '@miorin/x' })
  assert.throws(() => guard.css(''), RangeError)
  assert.throws(() => guard.css('   '), RangeError)
  assert.throws(() => guard.css([]), RangeError)
})

test('archive-style guard enforces blocked built-ins, safeAttr opt-in, HOC re-entry, and read-only views', () => {
  const guard = createReadonlyConversationGuard({
    selfPlugin: '@miorin/dsh-archived-session-viewer',
    safeAttr: 'data-archive-safe',
    allowBranch: true,
    composer: 'resident',
    extraReadingControls: [...COMPOSER_STAT_CONTROLS, ...SESSION_PANEL_CONTROLS],
    readonlyViews: READONLY_VIEW_PLUGINS,
    contextMenuTargets: ['[data-session-panel-project]'],
  })

  const root = makeNode(guard, {}, null, { rootSel: '[data-conversation-content]' })
  const outside = makeNode(guard, {}, null, { reading: true, isControl: true })
  const chat = makeNode(guard, { 'data-plugin': '@deepseek-ai/dsh-client-ui-chat' }, root)
  const btn = (parent: StubNode, reading = true) => makeNode(guard, {}, parent, { reading, isControl: true })
  const pluginNode = (name: string, parent: StubNode = chat) => makeNode(guard, { 'data-plugin': name }, parent)

  assert.equal(guard.allowed(outside as unknown as Element, root as unknown as Element), false, 'outside element is rejected')
  assert.equal(guard.allowed(btn(chat) as unknown as Element, root as unknown as Element), true)
  assert.equal(guard.allowed(btn(chat, false) as unknown as Element, root as unknown as Element), false)
  assert.equal(guard.allowed(btn(pluginNode('@miorin/dsh-session-rewind')) as unknown as Element, root as unknown as Element), false)
  assert.equal(guard.allowed(btn(pluginNode('')) as unknown as Element, root as unknown as Element), false, 'crashed slot entry stays blocked')
  assert.equal(guard.allowed(btn(makeNode(guard, { 'data-archive-safe': '' }, pluginNode('@miorin/dsh-repo-atelier')), false) as unknown as Element, root as unknown as Element), true)
  // Built-in schedule/timeline stay blocked even with safeAttr.
  assert.equal(
    guard.allowed(
      btn(makeNode(guard, { 'data-archive-safe': '' }, pluginNode('@deepseek-ai/dsh-client-ui-schedule')), true) as unknown as Element,
      root as unknown as Element,
    ),
    false,
  )
  assert.equal(guard.allowed(btn(pluginNode('@deepseek-ai/dsh-timeline'), true) as unknown as Element, root as unknown as Element), false)

  // HOC wrapper with host re-entry restores native reading controls while blocking wrapper controls and nested plugins.
  const hocWrap = makeNode(guard, { 'data-plugin': '@miorin/dsh-session-caesura', 'data-slot-children': 'conversation.hero.frame' }, root)
  const hostReentry = makeNode(guard, { 'data-plugin': '@deepseek-ai/dsh-client-ui-conversation', 'data-slot-children': 'conversation.hero.frame' }, hocWrap)
  const innerChat = makeNode(guard, { 'data-plugin': '@deepseek-ai/dsh-client-ui-chat' }, hostReentry)
  assert.equal(guard.allowed(btn(hocWrap) as unknown as Element, root as unknown as Element), false)
  assert.equal(guard.allowed(btn(innerChat) as unknown as Element, root as unknown as Element), true)
  assert.equal(guard.allowed(btn(innerChat, false) as unknown as Element, root as unknown as Element), false)
  assert.equal(guard.allowed(btn(pluginNode('@miorin/dsh-session-caesura', innerChat)) as unknown as Element, root as unknown as Element), false)

  // Event handling: width handle, project row context menu, shortcuts, and readonly views.
  const live = btn(chat)
  const inert = btn(pluginNode('@miorin/dsh-next-actions'))
  const text = makeNode(guard, {}, chat)
  const widthHandle = makeNode(guard, {}, root, { widthHandle: true })
  const projectRow = makeNode(guard, {}, chat, { projectRow: true })
  const trajectory = makeNode(guard, { 'data-plugin': '@deepseek-ai/dsh-client-ui-trajectory' }, root)
  const trajectoryInput = makeNode(guard, {}, trajectory, { reading: true, isControl: true })
  const pluginInTrajectory = btn(pluginNode('@miorin/other', trajectory))

  assert.equal(dispatch(guard, root, 'pointerdown', widthHandle).stopped, false)
  assert.deepEqual(
    [dispatch(guard, root, 'pointerdown', inert).prevented, dispatch(guard, root, 'pointerdown', inert).stopped],
    [false, true],
  )
  assert.equal(dispatch(guard, root, 'click', live).prevented, false)
  assert.equal(dispatch(guard, root, 'click', inert).prevented, true)
  assert.equal(dispatch(guard, root, 'contextmenu', text).prevented, true)
  assert.equal(dispatch(guard, root, 'contextmenu', projectRow).prevented, false)
  assert.equal(dispatch(guard, root, 'keydown', projectRow, { key: 'F10', shiftKey: true }).prevented, false)

  for (const keys of [{ key: 'c', metaKey: true }, { key: 'p', metaKey: true }, { key: 'Escape' }, { key: 'PageDown' }]) {
    assert.equal(dispatch(guard, root, 'keydown', text, keys).prevented, false)
  }
  for (const keys of [{ key: 'v', metaKey: true }, { key: 'Enter', ctrlKey: true }, { key: 'x' }]) {
    assert.equal(dispatch(guard, root, 'keydown', live, keys).prevented, true)
  }
  for (const type of ['keydown', 'beforeinput', 'paste', 'cut']) {
    assert.equal(dispatch(guard, root, type, trajectoryInput, { key: 'a' }).prevented, false)
    assert.equal(dispatch(guard, root, type, pluginInTrajectory, { key: 'a' }).prevented, true)
  }
  for (const type of ['dblclick', 'dragenter', 'dragover', 'drop', 'submit']) {
    assert.equal(dispatch(guard, root, type, live).prevented, true)
  }
})

test('preview-style guard omits safeAttr cleanly and generates complementary hidden-composer CSS', () => {
  const guard = createReadonlyConversationGuard({
    selfPlugin: '@miorin/dsh-session-distill',
    allowBranch: false,
    composer: 'hidden',
  })

  assert.equal(guard.selectors.safe, null)
  assert.equal(guard.selectors.readonlyViews, null)
  assert.ok(guard.selectors.readingControls.includes('[data-clock] > button:first-of-type'))
  assert.ok(!guard.selectors.readingControls.includes('[data-clock] > button,'))
  assert.ok(guard.selectors.readingControls.includes('[data-question-reply] button'))
  assert.ok(guard.selectors.readingControls.includes('[data-testid="todo-panel"] :is(button, [role="button"])'))

  // Even a node carrying data-archive-safe stays blocked in a guard with no safeAttr.
  const root = makeNode(guard, {}, null, { rootSel: '.dsh-distill-native' })
  const thirdParty = makeNode(guard, { 'data-plugin': '@miorin/dsh-session-mention' }, root)
  const archiveSafeBtn = makeNode(guard, { 'data-archive-safe': '' }, thirdParty, { reading: true, isControl: true })
  assert.equal(guard.allowed(archiveSafeBtn as unknown as Element, root as unknown as Element), false)

  const css = guard.css('.dsh-distill-native')
  assert.ok(!css.includes(':not()'), 'omitted safeAttr must not produce empty :not() clauses')
  assert.ok(css.includes('.dsh-distill-native [data-conversation-tabs]'))
  assert.ok(css.includes('.dsh-distill-native [data-composer-card]'))
  assert.ok(css.includes('.dsh-distill-native [data-composer-dock]'))
  assert.ok(css.includes(`.dsh-distill-native [data-slot="conversation.input.dock"] :is(${BLOCKED_TRANSCRIPT_PLUGINS.join(', ')})`))
  assert.match(
    css,
    /@scope \(\.dsh-distill-native \[data-plugin\]:not\(\[data-plugin\^="@deepseek-ai\/"\], \[data-plugin="@miorin\/dsh-session-distill"\]\)\) to \(:is\(\[data-slot-children\], \[data-slot-factory-children\]\)\[data-plugin\^="@deepseek-ai\/"\]\)/,
  )
})

test('resident-composer CSS preserves tabs/composer seat and wraps comma-separated rootSelector safely', () => {
  const guard = createReadonlyConversationGuard({
    selfPlugin: '@miorin/dsh-archived-session-viewer',
    safeAttr: 'data-archive-safe',
    allowBranch: true,
    composer: 'resident',
    extraReadingControls: [...COMPOSER_STAT_CONTROLS, ...SESSION_PANEL_CONTROLS],
    readonlyViews: READONLY_VIEW_PLUGINS,
  })

  const css = guard.css(['[data-conversation-session="a"]', '[data-conversation-session="sub1"]'])
  assert.ok(css.includes(':is([data-conversation-session="a"], [data-conversation-session="sub1"]) { user-select: text'))
  assert.ok(!css.includes('data-conversation-tabs'))
  assert.ok(css.includes(':not([data-composer-seat] *)'))
  assert.ok(css.includes('[data-archive-safe], [data-archive-safe] *'))
  for (const selector of BASE_READING_CONTROLS) {
    assert.ok(guard.selectors.readingControls.includes(selector))
  }
})

test('mountDocument attaches and removes all capture listeners and no-ops without a DOM document', () => {
  const guard = createReadonlyConversationGuard({
    selfPlugin: '@miorin/dsh-session-distill',
    composer: 'hidden',
  })

  // Non-DOM call safely no-ops.
  const noop = guard.mountDocument('.dsh-distill-native', undefined)
  noop()

  const registered = new Map<string, Set<{ fn: EventListenerOrEventListenerObject; capture: unknown }>>()
  const fakeDoc = {
    addEventListener(type: string, fn: EventListenerOrEventListenerObject, capture?: boolean | AddEventListenerOptions) {
      let set = registered.get(type)
      if (!set) registered.set(type, (set = new Set()))
      set.add({ fn, capture })
    },
    removeEventListener(type: string, fn: EventListenerOrEventListenerObject, capture?: boolean | EventListenerOptions) {
      const set = registered.get(type)
      if (!set) return
      for (const entry of set) {
        if (entry.fn === fn && entry.capture === capture) set.delete(entry)
      }
      if (set.size === 0) registered.delete(type)
    },
  }

  let activeSelector: string | null = '.dsh-distill-native'
  const cleanup = guard.mountDocument(() => activeSelector, fakeDoc)
  assert.deepEqual([...registered.keys()], [...CONVERSATION_EVENTS])
  for (const entries of registered.values()) {
    assert.equal(entries.size, 1)
    assert.equal([...entries][0]!.capture, true)
  }

  const root = makeNode(guard, {}, null, { rootSel: '.dsh-distill-native' })
  const disallowedBtn = makeNode(guard, {}, root, { reading: false, isControl: true })
  const outsideBtn = makeNode(guard, {}, null, { reading: false, isControl: true })
  const listener = [...registered.get('click')!][0]!.fn as (event: unknown) => void

  const insideClick = {
    type: 'click',
    target: disallowedBtn,
    prevented: false,
    stopped: false,
    preventDefault() { this.prevented = true },
    stopPropagation() { this.stopped = true },
  }
  listener(insideClick)
  assert.deepEqual([insideClick.prevented, insideClick.stopped], [true, true])

  const outsideClick = {
    type: 'click',
    target: outsideBtn,
    prevented: false,
    stopped: false,
    preventDefault() { this.prevented = true },
    stopPropagation() { this.stopped = true },
  }
  listener(outsideClick)
  assert.deepEqual([outsideClick.prevented, outsideClick.stopped], [false, false])

  activeSelector = null
  const inactiveClick = {
    type: 'click',
    target: disallowedBtn,
    prevented: false,
    stopped: false,
    preventDefault() { this.prevented = true },
    stopPropagation() { this.stopped = true },
  }
  listener(inactiveClick)
  assert.deepEqual([inactiveClick.prevented, inactiveClick.stopped], [false, false])

  cleanup()
  assert.equal(registered.size, 0)
})

test('BASE_READING_CONTROLS covers both legacy and current chat return-to-bottom buttons', () => {
  assert.ok(BASE_READING_CONTROLS.includes('[data-conversation-overscroll] + div > button:only-child'))
  assert.ok(BASE_READING_CONTROLS.includes('[data-chat-following-tail] > div + div > button:only-child'))
})

test('emitted declaration file leaks no host, React, or Node imports or references', async () => {
  const dts = await readFile(new URL('../dist/index.d.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(dts, /^\s*(import\b|\/\/\/\s*<reference\b)/m)
})
