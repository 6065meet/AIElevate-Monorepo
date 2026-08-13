import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState
} from 'react'

interface UseAutoOverflowParams {
  /** Only measures/observes while true (i.e. `maxVisible === 'auto'`). */
  enabled: boolean
  /** Stable per-item keys, in render order. `null` for unkeyed items. */
  itemKeys: (string | null)[]
  /** The wrapping flex container that holds the rendered tag rows. */
  containerRef: RefObject<HTMLDivElement | null>
  /** A hidden, off-layout measurement copy of the "+N" overflow pill. */
  overflowRef: RefObject<HTMLDivElement | null>
}

/**
 * Measurable tag nodes: interactive react-aria collection rows, or the keyed
 * wrapper spans the static (non-interactive) layout renders.
 */
const MEASURED_ITEM_SELECTOR =
  '[role="row"][data-key], [data-overflow-item][data-key]'

/** Element whose column-gap separates the tags (TagList or the static wrap). */
const GAP_SOURCE_SELECTOR = '[role="grid"], [data-overflow-list]'

/**
 * Width available to the tag group. The container itself is a shrink-to-fit
 * flex/inline item — after truncation its own width equals its content, so it
 * can never report room to grow. The parent's content box (minus any siblings)
 * is the real budget, and is also what the ResizeObserver watches.
 */
function availableWidth(container: HTMLElement): number {
  const parent = container.parentElement
  if (!parent) {
    return 0
  }
  const style = getComputedStyle(parent)
  let width =
    parent.clientWidth -
    (Number.parseFloat(style.paddingLeft) || 0) -
    (Number.parseFloat(style.paddingRight) || 0)
  for (const child of parent.children) {
    if (child !== container && child instanceof HTMLElement) {
      width -= child.offsetWidth
    }
  }
  return Math.max(0, width)
}

/**
 * Drives `maxVisible="auto"` for {@link BasicTagGroup}.
 *
 * Returns the number of leading tags that fit on a single line of the available
 * width, reserving room for the "+N" overflow pill, or `undefined` until
 * measured (in which case the caller renders every tag so each can be measured).
 *
 * Strategy: render all tags, then read each measurable tag node's width
 * (react-aria collection rows or the static layout's keyed wrapper spans,
 * keyed by `data-key`), cache them, and compute the cut-off against the
 * parent's available width. react-aria renders its collection asynchronously, so
 * a `MutationObserver` re-measures when the rows actually appear; a
 * `ResizeObserver` on the **parent** recomputes from the cache when the
 * available space changes — both shrinking and growing (the container itself is
 * shrink-to-fit, so observing it would only ever report shrinkage). Layout reads
 * are 0 in environments without layout (e.g. jsdom), where it safely falls back
 * to "show all".
 */
export function useAutoOverflow({
  enabled,
  itemKeys,
  containerRef,
  overflowRef
}: UseAutoOverflowParams): number | undefined {
  const widthsRef = useRef<Map<string, number>>(new Map())
  const lastWidthRef = useRef<number>(-1)
  const itemKeysRef = useRef(itemKeys)
  itemKeysRef.current = itemKeys

  const [maxVisible, setMaxVisible] = useState<number | undefined>(undefined)

  const keySignature = itemKeys.join('|')

  /** Largest N whose first-N tags (+ the "+N" pill when N < total) fit the width. */
  const computeFit = useCallback((): number | undefined => {
    const container = containerRef.current
    if (!container) {
      return undefined
    }

    const available = availableWidth(container)
    if (available === 0) {
      return undefined
    }

    const keys = itemKeysRef.current
    const widths = keys.map(key =>
      key != null ? widthsRef.current.get(key) : undefined
    )
    if (widths.some(width => width == null)) {
      return undefined
    }

    const gapSource = container.querySelector(GAP_SOURCE_SELECTOR) ?? container
    const gap = Number.parseFloat(getComputedStyle(gapSource).columnGap) || 0
    const overflowWidth = overflowRef.current?.offsetWidth ?? 0

    const total = widths.length
    let used = 0
    let count = 0
    for (let index = 0; index < total; index++) {
      const width = widths[index] ?? 0
      const add = (count > 0 ? gap : 0) + width
      if (used + add <= available) {
        used += add
        count++
      } else {
        break
      }
    }

    // When some tags are hidden, the "+N" pill must fit too — drop tags until it does.
    if (count < total) {
      while (count > 0 && used + gap + overflowWidth > available) {
        const width = widths[count - 1] ?? 0
        used -= width + (count > 1 ? gap : 0)
        count--
      }
    }

    return count
  }, [containerRef, overflowRef])

  /** Read the currently-rendered rows into the width cache, then recompute. */
  const measureAndCompute = useCallback(() => {
    const container = containerRef.current
    if (!container) {
      return
    }

    const rows = container.querySelectorAll(MEASURED_ITEM_SELECTOR)
    for (const row of rows) {
      const key = row.getAttribute('data-key')
      if (key != null && row instanceof HTMLElement) {
        widthsRef.current.set(key, row.offsetWidth)
      }
    }

    lastWidthRef.current = availableWidth(container)
    const next = computeFit()
    if (next !== undefined) {
      setMaxVisible(next)
    }
  }, [containerRef, computeFit])

  // Re-measure from scratch whenever the item set changes: drop the cache and
  // render every tag again so each can be measured.
  useLayoutEffect(() => {
    widthsRef.current = new Map()
    lastWidthRef.current = -1
    setMaxVisible(undefined)
  }, [keySignature])

  // Observe content (rows render asynchronously) and the parent's width,
  // (re)computing the cut-off as each becomes available or changes.
  useLayoutEffect(() => {
    if (!enabled) {
      setMaxVisible(undefined)
      return
    }

    const container = containerRef.current
    if (!container) {
      return
    }

    measureAndCompute()

    // Watch the parent: it reflects available space whether we grew or shrank.
    // (Our own truncation changes the container's size but not the parent's
    // width, which the lastWidth guard filters out anyway.)
    const observed = container.parentElement ?? container
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            const width = availableWidth(container)
            if (width === lastWidthRef.current) {
              return
            }
            lastWidthRef.current = width
            const next = computeFit()
            if (next !== undefined) {
              setMaxVisible(next)
            }
          })
    resizeObserver?.observe(observed)

    // react-aria renders its collection after this effect, so re-measure when the
    // rows are added (and whenever the rendered set changes).
    const mutationObserver =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => measureAndCompute())
    mutationObserver?.observe(container, { childList: true, subtree: true })

    return () => {
      resizeObserver?.disconnect()
      mutationObserver?.disconnect()
    }
  }, [enabled, keySignature, measureAndCompute, computeFit, containerRef])

  return enabled ? maxVisible : undefined
}
