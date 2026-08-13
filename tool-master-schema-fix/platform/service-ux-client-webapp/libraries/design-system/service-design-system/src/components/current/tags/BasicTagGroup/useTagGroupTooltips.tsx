import { isFocusVisible } from '@react-aria/interactions'
import React, {
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { TooltipTriggerStateContext } from 'react-aria-components'
import { useTooltipTriggerState } from 'react-stately'
import { Tooltip } from '@/service-design-system/components/ui/tooltip'

const TAG_ROW_SELECTOR = '[role="row"][data-key]'

/** Escape a value for safe use inside a CSS attribute selector. */
function escapeAttr(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value)
  }
  return value.replace(/["\\]/g, '\\$&')
}

function tagRowFromTarget(target: EventTarget | null): Element | null {
  return target instanceof Element ? target.closest(TAG_ROW_SELECTOR) : null
}

export interface UseTagGroupTooltipsOptions {
  /** Tooltip content for a tag by its `data-key`; return null/undefined for none. */
  getContent: (key: string) => ReactNode
}

export interface TagGroupTooltips {
  /** Attach to the delegation wrapper that contains the tags. */
  groupRef: RefObject<HTMLDivElement | null>
  /** Focus/hover/press handlers to spread on the same wrapper. */
  delegationProps: {
    onPointerOver: (event: React.PointerEvent<Element>) => void
    onPointerOut: (event: React.PointerEvent<Element>) => void
    onPointerDown: (event: React.PointerEvent<Element>) => void
    onFocus: (event: React.FocusEvent<Element>) => void
    onBlur: (event: React.FocusEvent<Element>) => void
  }
  /** The shared tooltip overlay (or null when nothing is shown). Render as-is. */
  tooltip: ReactNode
}

/**
 * Drives one shared, accessible tooltip for a tag collection via group-level
 * focus/hover delegation. This is the only viable approach for collection tags:
 * a react-aria `Tag` can't be a `<TooltipTrigger>` child (it doesn't consume the
 * FocusableProvider context) and the collection renders item content from a
 * snapshot, so a tooltip can't live inside a tag driven by its own state.
 *
 * Behaviour matches react-aria's own tooltips by reusing its primitives:
 * `useTooltipTriggerState` (warmup/cooldown timing), `getInteractionModality` +
 * `pointerType` (ignore touch), `isFocusVisible` (keyboard focus only),
 * press-to-close, and a document-level Escape listener. The live tag element is
 * resolved lazily by `data-key` because react-aria re-creates a tag's DOM node
 * when its focus state first changes, which would strand a captured reference.
 * Only tags whose `getContent` returns a value ever open a tooltip.
 */
export function useTagGroupTooltips({
  getContent
}: UseTagGroupTooltipsOptions): TagGroupTooltips {
  const tooltipId = useId()
  const state = useTooltipTriggerState({})
  const [openKey, setOpenKey] = useState<string | null>(null)
  const openKeyRef = useRef<string | null>(null)
  openKeyRef.current = openKey
  const groupRef = useRef<HTMLDivElement>(null)
  const isHovered = useRef(false)
  const isFocused = useRef(false)

  // Lazy ref: react-aria reads `.current` when it needs to position, and we
  // re-resolve the live node each time. Getter + no-op setter so the object
  // matches `RefObject` without a type assertion.
  const triggerRef = useRef<RefObject<Element | null>>({
    get current(): Element | null {
      const group = groupRef.current
      const key = openKeyRef.current
      if (group === null || key === null) {
        return null
      }
      return group.querySelector(`[role="row"][data-key="${escapeAttr(key)}"]`)
    },
    set current(_value: Element | null) {
      // react-aria never writes to the trigger ref; ignore.
    }
  })

  const hideIfIdle = (immediate?: boolean) => {
    if (!isHovered.current && !isFocused.current) {
      state.close(immediate)
      setOpenKey(null)
    }
  }

  const onPointerOver = (event: React.PointerEvent<Element>) => {
    const row = tagRowFromTarget(event.target)
    // Ignore touch — tooltips are for mouse/pen hover and keyboard focus, matching
    // react-aria's useHover (which ignores touch).
    if (row === null || event.pointerType === 'touch') {
      return
    }
    const key = row.getAttribute('data-key')
    if (key === null || getContent(key) == null) {
      return
    }
    isHovered.current = true
    setOpenKey(key)
    state.open(false) // hover → warmup delay
  }

  const onPointerOut = (event: React.PointerEvent<Element>) => {
    const row = tagRowFromTarget(event.target)
    if (row === null) {
      return
    }
    const related = event.relatedTarget
    if (related instanceof Node && row.contains(related)) {
      return
    }
    isHovered.current = false
    hideIfIdle()
  }

  const onPointerDown = (event: React.PointerEvent<Element>) => {
    if (tagRowFromTarget(event.target) === null) {
      return
    }
    // Pressing the trigger dismisses the tooltip (matches react-aria).
    isHovered.current = false
    isFocused.current = false
    hideIfIdle(true)
  }

  const onFocus = (event: React.FocusEvent<Element>) => {
    // Only ever open here. On keyboard entry react-aria focuses the group
    // container and synchronously moves focus to the first tag (a nested focus),
    // so closing on the container branch would cancel the tag that just opened.
    // Closing is handled on blur.
    const row = tagRowFromTarget(event.target)
    if (row === null || !isFocusVisible()) {
      return
    }
    const key = row.getAttribute('data-key')
    if (key === null || getContent(key) == null) {
      return
    }
    isFocused.current = true
    setOpenKey(key)
    state.open(true) // focus → immediate
  }

  const onBlur = (event: React.FocusEvent<Element>) => {
    const row = tagRowFromTarget(event.target)
    if (row === null) {
      return
    }
    const related = event.relatedTarget
    if (related instanceof Node && row.contains(related)) {
      return
    }
    isFocused.current = false
    isHovered.current = false
    hideIfIdle(true)
  }

  // Document-level Escape, mirroring react-aria's useTooltipTrigger. The latest
  // close fn is held in a ref so the listener effect only depends on isOpen.
  const closeRef = useRef<(immediate: boolean) => void>(() => {})
  closeRef.current = (immediate: boolean) => {
    isHovered.current = false
    isFocused.current = false
    state.close(immediate)
    setOpenKey(null)
  }
  useEffect(() => {
    if (!state.isOpen) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        closeRef.current(true)
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [state.isOpen])

  // aria-describedby can't be forwarded through a react-aria Tag's props, so set
  // it on the live focused tag (resolved after commit) while the tooltip is open.
  useLayoutEffect(() => {
    const group = groupRef.current
    if (!state.isOpen || group === null || openKey === null) {
      return
    }
    const row = group.querySelector(
      `[role="row"][data-key="${escapeAttr(openKey)}"]`
    )
    if (row === null) {
      return
    }
    row.setAttribute('aria-describedby', tooltipId)
    return () => row.removeAttribute('aria-describedby')
  }, [state.isOpen, openKey, tooltipId])

  const content = openKey !== null ? getContent(openKey) : null
  const tooltip =
    content == null ? null : (
      // react-aria's <Tooltip> reads its open state from context; provide the
      // real tooltip state so warmup/cooldown timing comes from react-aria.
      <TooltipTriggerStateContext.Provider value={state}>
        <Tooltip key={openKey} triggerRef={triggerRef.current}>
          <span id={tooltipId} className="block max-w-xs whitespace-normal">
            {content}
          </span>
        </Tooltip>
      </TooltipTriggerStateContext.Provider>
    )

  return {
    groupRef,
    delegationProps: {
      onPointerOver,
      onPointerOut,
      onPointerDown,
      onFocus,
      onBlur
    },
    tooltip
  }
}
