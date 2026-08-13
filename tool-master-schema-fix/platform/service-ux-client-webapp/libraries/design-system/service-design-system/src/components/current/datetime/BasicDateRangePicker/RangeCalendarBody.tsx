import type React from 'react'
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
import {
  IndependentRangeCalendar,
  type IndependentVisibleMonths,
  RESERVE_SIX_WEEKS_WHEN_ABOVE
} from './IndependentRangeCalendar'

/**
 * Number of month grids the range calendar shows side by side.
 * - `1` — single month (the legacy behavior)
 * - `2` — two months side by side
 */
export type RangeCalendarVisibleMonths = 1 | 2

export interface RangeCalendarBodyProps
  extends Omit<React.ComponentProps<typeof RangeCalendar>, 'children'> {
  /**
   * How many month grids to render side by side. Consumers resolve this from the
   * measured room around the trigger (see `useSmartCalendarLayout`); defaults to
   * two if omitted.
   */
  numberOfMonths?: RangeCalendarVisibleMonths
  /**
   * When two months are shown, whether each is navigated independently (default)
   * or locked to consecutive months with a single shared Prev/Next.
   */
  independentMonths?: boolean
  /** Initial month for each calendar in independent mode. */
  defaultVisibleMonths?: IndependentVisibleMonths
}

// Hide the leading/trailing filler days of adjacent months in multi-month mode.
// Without this the same date renders in two grids at once (e.g. Feb 1 shows as a
// trailing cell of January and as a real cell of February) and, because both are
// inside the widened visible range, both would be selectable.
const HIDDEN_OUTSIDE_MONTH_CLASS = 'invisible pointer-events-none'

const renderHeaderCell = (day: string) => (
  <CalendarHeaderCell>{day}</CalendarHeaderCell>
)

// Bounds the calendar to the popover's (RAC-clamped) height so the day grid can
// scroll instead of the whole calendar spilling out of the popover.
const CALENDAR_FLEX_CLASS = 'flex min-h-0 flex-col'
// Wraps a month's day grid so ONLY the weeks scroll when vertical space runs
// out — the month/year header (and its break-out dropdowns) stays outside this
// region, always visible. Scrolling is the last resort after the responsive
// density steps; on roomy viewports the grid never overflows so no scrollbar
// appears. `p-1.5` keeps day-cell focus rings (which extend ~4px past the cell)
// from being clipped by the overflow on the edge rows/columns. When the popover
// opens above the trigger it also reserves a full 6-week height so month-to-month
// height changes don't shift the nav buttons (see RESERVE_SIX_WEEKS_WHEN_ABOVE).
const GRID_SCROLL_CLASS = cn(
  'min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-1.5',
  RESERVE_SIX_WEEKS_WHEN_ABOVE
)

/**
 * Renders the `RangeCalendar` contents for the date range picker, supporting a
 * single month or two side-by-side months.
 *
 * react-aria only allows selecting dates inside the calendar's visible range, so
 * in a single-month view the adjacent-month days shown to fill the grid are
 * disabled — the user must page to the next month to pick an early-next-month
 * date. Rendering two months (via `visibleDuration` + a second `CalendarGrid`
 * offset by one month) widens the visible range so those dates become directly
 * selectable, which is the whole point of the two-calendar view.
 */
export function RangeCalendarBody({
  numberOfMonths,
  independentMonths = true,
  defaultVisibleMonths,
  className,
  ...props
}: RangeCalendarBodyProps) {
  const resolvedMonths: RangeCalendarVisibleMonths = numberOfMonths ?? 2

  // Two independently-navigated months (the default): each has its own
  // Prev/Next and month/year dropdowns, for long ranges.
  if (resolvedMonths === 2 && independentMonths) {
    return (
      <IndependentRangeCalendar
        className={className}
        defaultVisibleMonths={defaultVisibleMonths}
        {...props}
      />
    )
  }

  if (resolvedMonths === 1) {
    return (
      <RangeCalendar className={cn(CALENDAR_FLEX_CLASS, className)} {...props}>
        <CalendarHeading />
        <div className={GRID_SCROLL_CLASS}>
          <CalendarGrid>
            <CalendarGridHeader>{renderHeaderCell}</CalendarGridHeader>
            <CalendarGridBody>
              {date => <CalendarCell date={date} />}
            </CalendarGridBody>
          </CalendarGrid>
        </div>
      </RangeCalendar>
    )
  }

  return (
    <RangeCalendar
      className={cn(CALENDAR_FLEX_CLASS, className)}
      // Widen the selectable range to span both months and step the Previous/
      // Next buttons by a single month (a sliding window) rather than jumping a
      // full page, which is the default.
      visibleDuration={{ months: resolvedMonths }}
      pageBehavior="single"
      {...props}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 sm:flex-row">
        {Array.from({ length: resolvedMonths }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length month offsets, order is stable
          <div key={index} className="flex min-h-0 flex-col">
            <CalendarHeading
              offset={index}
              showPrevious={index === 0}
              showNext={index === resolvedMonths - 1}
            />
            <div className={GRID_SCROLL_CLASS}>
              <CalendarGrid offset={{ months: index }}>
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
        ))}
      </div>
    </RangeCalendar>
  )
}
