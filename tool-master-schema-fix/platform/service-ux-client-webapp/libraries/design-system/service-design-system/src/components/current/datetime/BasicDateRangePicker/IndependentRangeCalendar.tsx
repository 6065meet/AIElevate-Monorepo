import {
  type CalendarDate,
  endOfMonth,
  getLocalTimeZone,
  isSameMonth,
  startOfMonth,
  toCalendarDate,
  today
} from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import type React from 'react'
import { useContext, useState } from 'react'
import {
  DateRangePickerStateContext,
  type DateValue,
  RangeCalendarStateContext
} from 'react-aria-components'
import {
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarHeading,
  RangeCalendar
} from '@/service-design-system/index'
import { cn } from '@/service-design-system/lib/utils'

/** Initial month shown by each of the two independent calendars. */
export interface IndependentVisibleMonths {
  /** Left calendar's initial month. */
  start?: CalendarDate
  /** Right calendar's initial month. */
  end?: CalendarDate
}

export interface IndependentRangeCalendarProps
  extends Omit<
    React.ComponentProps<typeof RangeCalendar>,
    | 'children'
    | 'visibleDuration'
    | 'focusedValue'
    | 'defaultFocusedValue'
    | 'selectionAlignment'
    | 'pageBehavior'
  > {
  /**
   * Initial month for each calendar. When a side is omitted it is derived from
   * the selected/`defaultValue` range, else today (left) and the month after
   * (right). Always coerced so the left month stays before the right.
   */
  defaultVisibleMonths?: IndependentVisibleMonths
}

// Half-width (in months) of the fixed visible window on each side of the initial
// focus. The window spans `2 * this + 1` months and bounds how far each calendar
// can be navigated; generous enough for realistic long ranges. Only the two
// chosen months are ever rendered, so a wide window costs nothing to display.
const WINDOW_HALF_MONTHS = 60

/**
 * Reserve a full 6-week calendar height, but ONLY when the popover opens ABOVE the
 * trigger (`data-placement=top` on the `group/cal-popover`, set by react-aria).
 *
 * When the popover is above, react-aria anchors it at its BOTTOM edge, so a month
 * with fewer weeks makes the calendar shorter and pulls the prev/next buttons down
 * between navigations — right where the cursor is (a mis-click hazard). Reserving
 * the tallest (6-week) height keeps it fixed. Below placement is top-anchored (the
 * buttons don't move), and side placement gets its height from the viewport, so
 * neither reserves — they keep their natural, whitespace-free per-month height.
 *
 * Values are the rendered 6-week grid-scroll-container height at each responsive
 * day-cell density (36 / 32 / 28px cells + row spacing — see calendar.tsx).
 */
export const RESERVE_SIX_WEEKS_WHEN_ABOVE =
  '[--cal-6wk:279px] [@media(min-height:601px)_and_(max-height:640px)]:[--cal-6wk:255px] [@media(min-height:481px)_and_(max-height:600px)]:[--cal-6wk:239px] [@media(max-height:480px)]:[--cal-6wk:215px] group-data-[placement=top]/cal-popover:min-h-[var(--cal-6wk)]'

// `p-1.5` keeps day-cell focus rings (which extend ~4px past the cell) from being
// clipped by the scroll container's overflow on the edge rows/columns.
const GRID_SCROLL_CLASS = cn(
  'min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-1.5',
  RESERVE_SIX_WEEKS_WHEN_ABOVE
)
// Hide adjacent-month filler days so each grid shows only its own month (and the
// same date can't render/select in two grids at once).
const HIDDEN_OUTSIDE_MONTH_CLASS = 'invisible pointer-events-none'

const renderHeaderCell = (day: string) => (
  <CalendarHeaderCell>{day}</CalendarHeaderCell>
)

/** Whole months from `a` to `b` (assumes a Gregorian-like calendar). */
const monthsBetween = (a: CalendarDate, b: CalendarDate): number =>
  (b.year - a.year) * 12 + (b.month - a.month)

const clampMonth = (
  month: CalendarDate,
  min: CalendarDate | undefined,
  max: CalendarDate | undefined
): CalendarDate => {
  if (min && month.compare(min) < 0) {
    return min
  }
  if (max && month.compare(max) > 0) {
    return max
  }
  return month
}

const monthOf = (value: DateValue | null | undefined): CalendarDate | null =>
  value ? startOfMonth(toCalendarDate(value)) : null

const resolveInitialMonths = (
  range: RangeValue<DateValue> | null | undefined,
  defaults: IndependentVisibleMonths | undefined,
  minMonth: CalendarDate | undefined,
  maxMonth: CalendarDate | undefined
): { left: CalendarDate; right: CalendarDate } => {
  const currentMonth = startOfMonth(today(getLocalTimeZone()))

  let left = defaults?.start ?? monthOf(range?.start) ?? currentMonth
  let right = defaults?.end ?? monthOf(range?.end) ?? left.add({ months: 1 })

  // Keep left strictly before right.
  if (right.compare(left) <= 0) {
    right = left.add({ months: 1 })
  }

  // Respect the calendar's own bounds, preserving left < right.
  left = clampMonth(left, minMonth, maxMonth?.subtract({ months: 1 }))
  right = clampMonth(right, left.add({ months: 1 }), maxMonth)

  return { left, right }
}

/**
 * A two-month range calendar whose months are navigated INDEPENDENTLY (each has
 * its own Prev/Next and month/year dropdowns), for picking long ranges without
 * paging month-by-month.
 *
 * react-aria only supports one contiguous visible range whose position follows a
 * single focused date. Rather than fight that, this uses ONE stock `RangeCalendar`
 * over a large FIXED visible window (so range selection, cross-month hover preview,
 * and keyboard all keep working) and:
 * - renders only the two chosen months by offsetting their grids/headings within
 *   the window, driving each side's navigation from its own state — blocked so the
 *   left month can never reach or pass the right (and vice-versa) and so neither
 *   leaves the window;
 * - overrides the calendar state (via a nested `RangeCalendarStateContext`) so that
 *   keyboard arrow navigation is CLAMPED to the two rendered months and can't wander
 *   into the hidden months between them (which are inside the wide window and would
 *   otherwise be focusable). Focus is left uncontrolled, so hover preview and range
 *   selection behave exactly as in a normal calendar.
 */
export function IndependentRangeCalendar({
  className,
  defaultVisibleMonths,
  value,
  defaultValue,
  minValue,
  maxValue,
  ...props
}: IndependentRangeCalendarProps) {
  const minMonth = monthOf(minValue) ?? undefined
  const maxMonth = monthOf(maxValue) ?? undefined

  // Inside a DateRangePicker the selected value comes from context, not a prop —
  // read it so the initial months can open on the current range.
  const dateRangePickerState = useContext(DateRangePickerStateContext)
  const contextRange = dateRangePickerState?.value as
    | RangeValue<DateValue>
    | null
    | undefined

  const [{ left: leftInit, right: rightInit }] = useState(() =>
    resolveInitialMonths(
      value ?? contextRange ?? defaultValue,
      defaultVisibleMonths,
      minMonth,
      maxMonth
    )
  )

  return (
    <RangeCalendar
      className={cn('flex min-h-0 flex-col', className)}
      // value / min / max come from the DateRangePicker context; passing them here
      // would double-control the calendar. The window is intentionally large and
      // centred on the initial focus so either calendar can be navigated ~5 years
      // out without react-aria ever repositioning the visible range.
      visibleDuration={{ months: 2 * WINDOW_HALF_MONTHS + 1 }}
      selectionAlignment="center"
      defaultFocusedValue={leftInit}
      pageBehavior="single"
      {...props}
    >
      <IndependentRangeCalendarBody
        leftInit={leftInit}
        rightInit={rightInit}
        minMonth={minMonth}
        maxMonth={maxMonth}
      />
    </RangeCalendar>
  )
}

interface IndependentRangeCalendarBodyProps {
  leftInit: CalendarDate
  rightInit: CalendarDate
  minMonth: CalendarDate | undefined
  maxMonth: CalendarDate | undefined
}

function IndependentRangeCalendarBody({
  leftInit,
  rightInit,
  minMonth,
  maxMonth
}: IndependentRangeCalendarBodyProps) {
  const state = useContext(RangeCalendarStateContext)
  const [{ left, right }, setMonths] = useState({
    left: leftInit,
    right: rightInit
  })

  if (!state) {
    return null
  }

  const windowStart = startOfMonth(toCalendarDate(state.visibleRange.start))
  const windowEnd = startOfMonth(toCalendarDate(state.visibleRange.end))
  // Navigation is bounded by the window, tightened by the calendar's own min/max.
  const lowBound =
    minMonth && minMonth.compare(windowStart) > 0 ? minMonth : windowStart
  const highBound =
    maxMonth && maxMonth.compare(windowEnd) < 0 ? maxMonth : windowEnd

  const leftOffset = monthsBetween(windowStart, left)
  const rightOffset = monthsBetween(windowStart, right)
  const gap = rightOffset - leftOffset

  const focused = toCalendarDate(state.focusedDate)
  const inRenderedMonth = (date: CalendarDate): boolean =>
    isSameMonth(date, left) || isSameMonth(date, right)

  // Snap a would-be focus target back onto one of the two rendered months so
  // keyboard navigation can't land in the hidden months between them. Moving off
  // the far edge of one month jumps to the near edge of the other; moving off the
  // outer edges stops.
  const clampFocus = (target: CalendarDate, forward: boolean): CalendarDate => {
    if (inRenderedMonth(target)) {
      return target
    }
    if (target.compare(startOfMonth(left)) < 0) {
      return startOfMonth(left)
    }
    if (target.compare(endOfMonth(right)) > 0) {
      return endOfMonth(right)
    }
    return forward ? startOfMonth(right) : endOfMonth(left)
  }
  const moveFocus = (target: CalendarDate, forward: boolean) => {
    state.setFocusedDate(clampFocus(target, forward))
  }

  // Reuse all of react-aria's cell rendering / hover / selection / keyboard wiring,
  // but replace the focus-movement methods so arrow keys stay within the two shown
  // months. These are overridden IN PLACE on the state object rather than on a copy
  // because react-aria keys the grid's aria-label metadata off the state object's
  // identity (a WeakMap); a spread copy would not be found. (The focus-movement
  // methods bypass `setFocusedDate` internally, so each must be overridden — this is
  // the single choke point for keyboard focus.)
  state.focusNextDay = () => moveFocus(focused.add({ days: 1 }), true)
  state.focusPreviousDay = () => moveFocus(focused.subtract({ days: 1 }), false)
  state.focusNextRow = () => moveFocus(focused.add({ weeks: 1 }), true)
  state.focusPreviousRow = () =>
    moveFocus(focused.subtract({ weeks: 1 }), false)
  state.focusSectionStart = () => moveFocus(startOfMonth(focused), false)
  state.focusSectionEnd = () => moveFocus(endOfMonth(focused), true)
  state.focusNextSection = (larger?: boolean) =>
    moveFocus(focused.add(larger ? { years: 1 } : { months: 1 }), true)
  state.focusPreviousSection = (larger?: boolean) =>
    moveFocus(focused.subtract(larger ? { years: 1 } : { months: 1 }), false)

  // Keep the focused date on a rendered month after navigating a side away from it,
  // so keyboard focus never sits on a month that is no longer shown.
  const setLeftMonth = (month: CalendarDate) => {
    const next = clampMonth(month, lowBound, right.subtract({ months: 1 }))
    setMonths({ left: next, right })
    if (!isSameMonth(focused, next) && !isSameMonth(focused, right)) {
      state.setFocusedDate(next)
    }
  }
  const setRightMonth = (month: CalendarDate) => {
    const next = clampMonth(month, left.add({ months: 1 }), highBound)
    setMonths({ left, right: next })
    if (!isSameMonth(focused, left) && !isSameMonth(focused, next)) {
      state.setFocusedDate(next)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 sm:flex-row">
      <div className="flex min-h-0 flex-col">
        <CalendarHeading
          offset={leftOffset}
          testIdSuffix=""
          onNavigate={direction =>
            setLeftMonth(
              direction === 'previous'
                ? left.subtract({ months: 1 })
                : left.add({ months: 1 })
            )
          }
          previousDisabled={left.compare(lowBound) <= 0}
          // Moving forward would make the left month meet the right.
          nextDisabled={gap <= 1}
          onSelectVisibleMonth={month => setLeftMonth(startOfMonth(month))}
          // Left dropdowns may pick any month from the window start up to the
          // month before the right.
          visibleMonthBounds={{
            minValue: lowBound,
            maxValue: right.subtract({ days: 1 })
          }}
        />
        <div className={GRID_SCROLL_CLASS}>
          <CalendarGrid offset={{ months: leftOffset }}>
            <CalendarGridHeader>{renderHeaderCell}</CalendarGridHeader>
            <CalendarGridBody>
              {date => (
                <CalendarCell
                  date={date}
                  className={({ isOutsideMonth }) =>
                    isOutsideMonth ? HIDDEN_OUTSIDE_MONTH_CLASS : ''
                  }
                />
              )}
            </CalendarGridBody>
          </CalendarGrid>
        </div>
      </div>

      <div className="flex min-h-0 flex-col">
        <CalendarHeading
          offset={rightOffset}
          testIdSuffix="-1"
          onNavigate={direction =>
            setRightMonth(
              direction === 'previous'
                ? right.subtract({ months: 1 })
                : right.add({ months: 1 })
            )
          }
          // Moving back would make the right month meet the left.
          previousDisabled={gap <= 1}
          nextDisabled={right.compare(highBound) >= 0}
          onSelectVisibleMonth={month => setRightMonth(startOfMonth(month))}
          // Right dropdowns may pick any month from the one after the left up to
          // the window end.
          visibleMonthBounds={{
            minValue: left.add({ months: 1 }),
            maxValue: highBound
          }}
        />
        <div className={GRID_SCROLL_CLASS}>
          <CalendarGrid offset={{ months: rightOffset }}>
            <CalendarGridHeader>{renderHeaderCell}</CalendarGridHeader>
            <CalendarGridBody>
              {date => (
                <CalendarCell
                  date={date}
                  className={({ isOutsideMonth }) =>
                    isOutsideMonth ? HIDDEN_OUTSIDE_MONTH_CLASS : ''
                  }
                />
              )}
            </CalendarGridBody>
          </CalendarGrid>
        </div>
      </div>
    </div>
  )
}
