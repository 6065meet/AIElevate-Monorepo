import type { ColDef } from 'ag-grid-community'
import type { EmailDigestReportColDef } from '@/src/components/routes/EmailDigestRoute/schemas'
import type { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { EmailDigestReportsStore } from '@/src/stores/EmailDigestReportsStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { ReportActionsCell } from './ReportActionsCell'
import { ReportStatusCellRenderer } from './ReportStatusCellRenderer'
import { SendDateCellRenderer } from './SendDateCellRenderer'

/**
 * Creates column definitions for the Generated Reports grid.
 */
export function createReportsColumnDefinitions(
  t: UseTypedI18n['t']
): ColDef<EmailDigestReportEntity>[] {
  const columnDefs: EmailDigestReportColDef[] = [
    {
      field: 'title',
      flex: 2,
      tooltipField: 'title',
      pinned: null,
      lockPinned: true,
      lockPosition: 'left',
      lockVisible: true,
      minWidth: 200
    },
    {
      field: 'emailSentAt',
      tooltipField: 'emailSentAt',
      flex: 2,
      sort: 'desc',
      cellRenderer: SendDateCellRenderer
    },
    {
      field: 'status',
      flex: 1,
      cellRenderer: ReportStatusCellRenderer
    },
    {
      ...actionsColumn<EmailDigestReportEntity>({
        t,
        cellRenderer: ReportActionsCell
      })
    }
  ]

  return EmailDigestReportsStore.processColumnDefinitions(columnDefs, t)
}
