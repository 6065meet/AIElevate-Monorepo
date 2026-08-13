import type { ICellRendererParams } from 'ag-grid-community'
import { dateFormatter } from '@/src/libs/helpers/dates'

interface DateCellRendererProps<TData = any> {
  params: ICellRendererParams<TData, Date | string | undefined>
  format?: string
  fallback?: string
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
 *     <DateCellRenderer params={p} />
 *   )
 * }
 */
export const DateCellRenderer = <TData = any>({
  params,
  format = 'MM/dd/yyyy',
  fallback = ''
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

  return dateFormatter(isoDate, fallback).display(format)
}
