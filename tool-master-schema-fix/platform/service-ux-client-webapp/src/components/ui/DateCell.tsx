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

interface DateCellProps {
  value?: Date | string
  format?: string
  fallback?: string
  mode?: DateCellMode
}

/**
 * Shared cell renderer component for displaying dates in AG Grid tables
 * Uses the dateFormatter utility for consistent date formatting across the app
 */
export const DateCell = ({
  value,
  format = 'MM/dd/yyyy',
  fallback = EMPTY_VALUE_DISPLAY,
  mode = 'timestamp'
}: DateCellProps) => {
  if (!value) return <span>{fallback}</span>

  // Convert to ISO string if it's a Date object
  const isoDate = value instanceof Date ? value.toISOString() : value
  const formatter = dateFormatter(isoDate, fallback)
  const formatted =
    mode === 'calendar'
      ? formatter.displayCalendarDate(format)
      : formatter.display(format)

  return <span>{formatted}</span>
}

/**
 * Factory function to create a date cell renderer for AG Grid columns.
 * The optional format defaults to 'MM/dd/yyyy' and the optional fallback
 * (shown when the date is missing) defaults to EMPTY_VALUE_DISPLAY.
 */
export const createDateCellRenderer =
  (format?: string, fallback?: string, mode?: DateCellMode) =>
  // biome-ignore lint/suspicious/noExplicitAny: Generic data type for AG Grid params
  (params: ICellRendererParams<any, Date | string>) => {
    return (
      <DateCell
        value={params.value ?? undefined}
        format={format}
        fallback={fallback}
        mode={mode}
      />
    )
  }
