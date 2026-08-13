import type { ICellRendererParams } from 'ag-grid-community'
import { dateFormatter } from '@/src/libs/helpers/dates'

interface DateCellProps {
  value?: Date | string
  format?: string
  fallback?: string
}

/**
 * Shared cell renderer component for displaying dates in AG Grid tables
 * Uses the dateFormatter utility for consistent date formatting across the app
 */
export const DateCell = ({
  value,
  format = 'MM/dd/yyyy',
  fallback = '—'
}: DateCellProps) => {
  if (!value) return <span>{fallback}</span>

  // Convert to ISO string if it's a Date object
  const isoDate = value instanceof Date ? value.toISOString() : value

  return <span>{dateFormatter(isoDate, fallback).display(format)}</span>
}

/**
 * Factory function to create a date cell renderer for AG Grid columns
 * @param format - Optional date format string (default: 'MM/dd/yyyy')
 * @param fallback - Optional fallback string when date is missing (default: '—')
 */
export const createDateCellRenderer =
  (format?: string, fallback?: string) =>
  // biome-ignore lint/suspicious/noExplicitAny: Generic data type for AG Grid params
  (params: ICellRendererParams<any, Date | string>) => {
    return (
      <DateCell
        value={params.value ?? undefined}
        format={format}
        fallback={fallback}
      />
    )
  }
