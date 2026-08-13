import type React from 'react'
import {
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarHeading
} from '@/service-design-system/components/ui/calendar'
import { cn } from '@/service-design-system/lib/utils'
import { RESERVE_SIX_WEEKS_WHEN_ABOVE } from '../BasicDateRangePicker/IndependentRangeCalendar'

/**
 * Number of month grids the single-date calendar shows side by side.
 * - `1` — single month (the legacy behavior)
 * - `2` — two consecutive months side by side
 */
export type CalendarVisibleMonths = 1 | 2

export interface CalendarBodyProps
  extends Omit<React.ComponentProps<typeof Calendar>, 'children'> {
  /**
   * How many month grids to render side by side. Consumers resolve this from the
   * measured room around the trigger (see `useSmartCalendarLayout`); defaults to
   * two if omitted.
   */
  numberOfMonths?: CalendarVisibleMonths
}

// In two-month mode the visible range spans both months, so the trailing days of
// the first grid are the real (selectable) days of the second grid and vice
// versa. Hide those filler cells so each date renders — and is clickable — in
// exactly one grid. (Single-date selection unlike ranges, but the duplicate-cell
// problem is identical: widening `visibleDuration` makes adjacent-month days live
// in both grids.)
const HIDDEN_OUTSIDE_MONTH_CLASS = 'invisible pointer-events-none'

const renderHeaderCell = (day: string) => (
  <CalendarHeaderCell>{day}</CalendarHeaderCell>
)

// Bounds the calendar to the popover's (RAC-clamped) height so the day grid can
// scroll instead of the whole calendar spilling out of the popover.
const CALENDAR_FLEX_CLASS = 'flex min-h-0 flex-col'
// Wraps a month's day grid so ONLY the weeks scroll when vertical space runs out
// — the month/year header (and its break-out dropdowns) stays outside this
// region, always visible. `p-1.5` keeps day-cell focus rings from being clipped
// by the overflow on the edge rows/columns. When the popover opens above the
// trigger it also reserves a full 6-week height so month-to-month height changes
// don't shift the nav buttons under the cursor (see RESERVE_SIX_WEEKS_WHEN_ABOVE).
const GRID_SCROLL_CLASS = cn(
  'min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-1.5',
  RESERVE_SIX_WEEKS_WHEN_ABOVE
)

/**
 * Renders the `Calendar` contents for the single-date picker, supporting a
 * single month or two side-by-side consecutive months.
 *
 * react-aria only allows selecting dates inside the calendar's visible range, so
 * in a single-month view the adjacent-month days shown to fill the grid are
 * disabled — the user must page to the next month to pick an early-next-month
 * date. Rendering two months (via `visibleDuration` + a second `CalendarGrid`
 * offset by one month) widens the visible range so those dates become directly
 * selectable — the whole point of the two-month view for fields like "Start On"
 * where the desired date often falls in the following month.
 *
 * Unlike the range calendar the two months are NOT navigated independently: a
 * single date needs only one focus point, so a shared Prev/Next paging both
 * months by one (a sliding window) is simpler and less surprising.
 */
export function CalendarBody({
  numberOfMonths,
  className,
  ...props
}: CalendarBodyProps) {
  const resolvedMonths: CalendarVisibleMonths = numberOfMonths ?? 2

  if (resolvedMonths === 1) {
    return (
      <Calendar className={cn(CALENDAR_FLEX_CLASS, className)} {...props}>
        <CalendarHeading />
        <div className={GRID_SCROLL_CLASS}>
          <CalendarGrid>
            <CalendarGridHeader>{renderHeaderCell}</CalendarGridHeader>
            <CalendarGridBody>
              {date => <CalendarCell date={date} />}
            </CalendarGridBody>
          </CalendarGrid>
        </div>
      </Calendar>
    )
  }

  return (
    <Calendar
      className={cn(CALENDAR_FLEX_CLASS, className)}
      // Widen the selectable range to span both months and step Previous/Next by
      // a single month (a sliding window) rather than jumping a full page.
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
    </Calendar>
  )
}
