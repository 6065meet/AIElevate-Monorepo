import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { EmailDigestFrequencyCellRenderer } from './EmailDigestFrequencyCellRenderer'
import { EmailDigestStatusCellRenderer } from './EmailDigestStatusCellRenderer'
import type { EmailDigestSchedulerColDef } from './schemas'

/**
 * Creates column definitions for the email digest schedulers grid.
 * Note: The headerName property is automatically set via
 * EmailDigestStore.processColumnDefinitions().
 */
export function createColumnDefinitions(
  t: UseTypedI18n['t']
): EmailDigestSchedulerColDef[] {
  const columnDefs: EmailDigestSchedulerColDef[] = [
    {
      field: 'title',
      flex: 3,
      ...cellTextMode('ellipsis'),
      tooltipField: 'title',
      pinned: null,
      lockPosition: 'left',
      suppressMovable: true,
      lockVisible: true,
      lockPinned: true,
      sort: 'asc'
    },
    {
      field: 'frequency',
      pinned: null,
      lockPinned: true,
      flex: 1.5,
      cellRenderer: EmailDigestFrequencyCellRenderer,
      tooltipValueGetter: params => {
        if (!params.value) return ''
        return t(
          `routes.emailDigest.frequency.${params.value as EmailDigestDomain.EmailDigestSchedulerFrequencyEnum}`
        )
      }
    },
    {
      field: 'recipientsCount',
      pinned: null,
      lockPinned: true,
      flex: 1.5,
      ...cellTextMode('ellipsis'),
      tooltipValueGetter: params => {
        // Show full list of emails in tooltip
        const recipients = params.data?.recipients
        if (Array.isArray(recipients)) {
          return recipients.join(', ')
        }
        return ''
      }
    },
    {
      field: 'nextSendDate',
      pinned: null,
      lockPinned: true,
      flex: 2,
      valueGetter: params => params.data?.nextSendDateDisplay ?? '',
      tooltipValueGetter: params => params.data?.nextSendDateDisplay ?? ''
    },
    {
      field: 'status',
      pinned: null,
      lockPinned: true,
      flex: 1,
      cellRenderer: EmailDigestStatusCellRenderer,
      tooltipValueGetter: params => {
        if (!params.value) return ''
        return t(
          `routes.emailDigest.status.${params.value as EmailDigestDomain.EmailDigestSchedulerStatusEnum}`
        )
      }
    }
  ]

  return EmailDigestStore.processColumnDefinitions(columnDefs, t)
}
