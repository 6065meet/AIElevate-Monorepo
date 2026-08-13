import type { ColDef } from 'ag-grid-community'
import type { EmailDigestReportColDef } from '@/src/components/routes/EmailDigestRoute/schemas'
import type { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { EmailDigestReportsStore } from '@/src/stores/EmailDigestReportsStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { ReportActionsCell } from './ReportActionsCell'
import { ReportStatusCellRenderer } from './ReportStatusCellRenderer'
import { SendDateCellRenderer } from './SendDateCellRenderer'

const TRANS_BASE = 'routes.emailDigest.drawer.tabs.reports' as const

/**
 * Creates column definitions for the Generated Reports grid.
 * Row selection is handled via AG Grid's native rowSelection prop on DataGrid.
 */
export function createReportsColumnDefinitions(
  t: UseTypedI18n['t'],
  _store: EmailDigestReportsStore
): ColDef<EmailDigestReportEntity>[] {
  const columnDefs: EmailDigestReportColDef[] = [
    {
      colId: 'emailTitle',
      headerName: t(`${TRANS_BASE}.columns.emailTitle`),
      valueGetter: params => params.data?.emailTitle,
      tooltipValueGetter: params => params.data?.emailTitle,
      flex: 2,
      pinned: null,
      minWidth: 200
    },
    {
      colId: 'emailSentAt',
      headerName: t(`${TRANS_BASE}.columns.emailSentAt`),
      flex: 2,
      sort: 'desc',
      cellRenderer: SendDateCellRenderer
    },
    {
      field: 'recipientsSentTo',
      valueGetter: params => params.data?.recipientsSentTo.join(', '),
      tooltipValueGetter: params => params.data?.recipientsSentTo.join(', '),
      flex: 2,
      minWidth: 220,
      hide: true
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
