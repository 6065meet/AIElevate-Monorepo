import * as React from 'react'

const MOBILE_BREAKPOINT = 768

export function useIsMobile() {
  // Lazy-initialized from the real viewport so the FIRST render is already
  // correct — with an undefined initial value, mobile-dependent layout
  // (e.g. the sidebar rail) rendered desktop-first and visibly animated
  // into its collapsed state on page load.
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(() =>
    typeof window === 'undefined'
      ? undefined
      : window.innerWidth < MOBILE_BREAKPOINT
  )

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    }
    mql.addEventListener('change', onChange)
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  return !!isMobile
}

/**
 * Returns whether a control's inputs should stack, decided from whether its
 * single-row content OVERFLOWS the available width (observed with a
 * ResizeObserver), rather than a fixed breakpoint. This way a control that sizes
 * to its own content — e.g. an inline-label layout — never stacks, while one
 * constrained narrower than its inputs does. `ref` must point at the element whose
 * overflow is clipped (the field group): its `scrollWidth` gives the natural
 * single-row width and its `clientWidth` the available width.
 *
 * (A CSS container query can't do this: `container-type: inline-size` forces the
 * element's intrinsic width to 0, collapsing it in any content-sized layout.)
 */
export function useStackedInputs(
  ref: React.RefObject<HTMLElement | null>
): boolean {
  const [isStacked, setIsStacked] = React.useState(false)
  // The single-row width required to avoid overflow, captured at the moment the
  // content actually overflows (scrollWidth then equals the content's true width).
  // We can't read it while stacked or while the row has spare room, because then
  // scrollWidth just equals the element's own (filled) width.
  const requiredWidth = React.useRef(0)

  React.useEffect(() => {
    const element = ref.current
    if (typeof ResizeObserver === 'undefined' || !element) {
      return
    }
    const measure = () => {
      if (isStacked) {
        // Return to a single row once there is room for it again.
        if (element.clientWidth >= requiredWidth.current) {
          setIsStacked(false)
        }
      } else if (element.scrollWidth > element.clientWidth) {
        // The single row overflows: remember how much width it needs, then stack.
        requiredWidth.current = element.scrollWidth
        setIsStacked(true)
      }
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [ref, isStacked])

  return isStacked
}

/** Number of month grids to render side by side. */
export type CalendarMonthCount = 1 | 2

export interface SmartCalendarLayout {
  /**
   * Preferred popover placement:
   * - `'bottom end'` — stack below the input, right-aligned so the calendar sits
   *   near the (right-hand) calendar button rather than far away under a wide
   *   input. RAC flips to top and constrains height as needed.
   * - `'left'` / `'right'` — open beside the input (the side with more room) when
   *   there isn't vertical space to stack.
   */
  placement: 'bottom end' | 'left' | 'right'
  /** How many months fit in the chosen direction. */
  months: CalendarMonthCount
}

// Approximate popover footprints (incl. padding/gap) used to decide how many
// months fit and whether a side has room. Measured from the rendered calendar.
const TWO_MONTH_MIN_WIDTH = 560
const ONE_MONTH_MIN_WIDTH = 300

/**
 * Height the calendar needs to stack vertically without the day grid scrolling,
 * accounting for the responsive density steps in calendar.tsx (cells/padding
 * shrink as the viewport shortens) AND for a worst-case six-week month plus the
 * popover padding/offset. Kept slightly generous so borderline cases open beside
 * the input (full height) instead of stacking with a scrollbar.
 */
function estimateCalendarHeight(viewportHeight: number): number {
  if (viewportHeight > 640) {
    return 340
  }
  if (viewportHeight > 480) {
    return 300
  }
  return 255
}

const monthsForWidth = (availableWidth: number): CalendarMonthCount =>
  availableWidth >= TWO_MONTH_MIN_WIDTH ? 2 : 1

/**
 * Chooses where a range-calendar popover should open, and how many months to
 * show, from the ACTUAL room around the trigger (not a media query):
 * - Enough room above/below → stack vertically (`'bottom end'`, right-aligned to
 *   the calendar button).
 * - Otherwise open on the side with more room, BUT only when the calendar fits
 *   there without being clipped by the viewport edge (a horizontal cutoff is
 *   never acceptable).
 * - Otherwise stack vertically anyway and let the day grid scroll — a vertical
 *   scrollbar is the last resort, but preferable to a side calendar the viewport
 *   cuts off.
 *
 * `requestedMonths` (the consumer's explicit `numberOfMonths`) is always honoured
 * as the month count; only the PLACEMENT adapts so that many months fit. When it
 * is omitted, the count itself is chosen responsively from the available room.
 *
 * Re-measures on resize/scroll. Falls back to a sensible default (below) in
 * non-DOM environments.
 */
export function useSmartCalendarLayout(
  triggerRef: React.RefObject<HTMLElement | null>,
  requestedMonths?: CalendarMonthCount
): SmartCalendarLayout {
  const [layout, setLayout] = React.useState<SmartCalendarLayout>({
    placement: 'bottom end',
    months: requestedMonths ?? 2
  })

  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const computeLayout = () => {
      const triggerElement = triggerRef.current
      if (!triggerElement) {
        return
      }

      const rect = triggerElement.getBoundingClientRect()
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      const roomVertical = Math.max(viewportHeight - rect.bottom, rect.top)
      const roomLeft = rect.left
      const roomRight = viewportWidth - rect.right
      const roomSide = Math.max(roomLeft, roomRight)

      let next: SmartCalendarLayout
      if (roomVertical >= estimateCalendarHeight(viewportHeight)) {
        // Room to stack: below/above the control (right-aligned near the button).
        next = {
          placement: 'bottom end',
          months: requestedMonths ?? monthsForWidth(viewportWidth)
        }
      } else {
        // Vertically cramped. Prefer opening beside the control — but only when
        // that many months actually fit there. Otherwise stack anyway and let the
        // grid scroll, rather than let the calendar be clipped off the viewport.
        const months = requestedMonths ?? monthsForWidth(roomSide)
        const neededSideWidth =
          months === 2 ? TWO_MONTH_MIN_WIDTH : ONE_MONTH_MIN_WIDTH
        next =
          roomSide >= neededSideWidth
            ? { placement: roomRight >= roomLeft ? 'right' : 'left', months }
            : {
                placement: 'bottom end',
                months: requestedMonths ?? monthsForWidth(viewportWidth)
              }
      }

      setLayout(current =>
        current.placement === next.placement && current.months === next.months
          ? current
          : next
      )
    }

    computeLayout()
    window.addEventListener('resize', computeLayout)
    // Capture scroll from any ancestor so the measurement tracks the trigger.
    window.addEventListener('scroll', computeLayout, true)

    return () => {
      window.removeEventListener('resize', computeLayout)
      window.removeEventListener('scroll', computeLayout, true)
    }
  }, [triggerRef, requestedMonths])

  return layout
}
