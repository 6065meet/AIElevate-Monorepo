import type { ICellRendererParams } from 'ag-grid-community'
import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import { dateFormatter } from '@/src/libs/helpers/dates'

/**
 * Choose how to interpret the incoming ISO value.
 * - `timestamp` (default): renders the instant in the browser's local zone.
 *   Use for `updatedAt`, `checkin`, `source_modified_at`, etc.
 * - `calendar`: renders the calendar day with no zone shift. Use for date-only
 *   fields (contract effective dates, `next_send_date`, other `*_date`
 *   columns) so the displayed day matches what was entered in the picker.
 */
type DateCellMode = 'timestamp' | 'calendar'

// biome-ignore lint/suspicious/noExplicitAny: Generic data type for AG Grid params
interface DateCellRendererProps<TData = any> {
  params: ICellRendererParams<TData, Date | string | undefined>
  format?: string
  fallback?: string
  mode?: DateCellMode
}

/**
 * Reusable cell renderer component for displaying dates in AG Grid tables.
 * Uses the dateFormatter utility for consistent formatting across the application.
 *
 * @example
 * // In column definition:
 * {
 *   field: 'effectiveDate',
 *   cellRenderer: (p: ICellRendererParams<RowData, Date>) => (
 *     <DateCellRenderer params={p} mode="calendar" />
 *   )
 * }
 */

// biome-ignore lint/suspicious/noExplicitAny: Generic data type for AG Grid params
export const DateCellRenderer = <TData = any>({
  params,
  format = 'MM/dd/yyyy',
  fallback = EMPTY_VALUE_DISPLAY,
  mode = 'timestamp'
}: DateCellRendererProps<TData>) => {
  if (!params.value) return fallback

  let isoDate: string

  if (params.value instanceof Date) {
    isoDate = params.value.toISOString()
  } else if (typeof params.value === 'string') {
    isoDate = params.value
  } else {
    return fallback
  }

  const formatter = dateFormatter(isoDate, fallback)
  return mode === 'calendar'
    ? formatter.displayCalendarDate(format)
    : formatter.display(format)
}
