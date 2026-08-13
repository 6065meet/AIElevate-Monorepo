import type { ICellRendererParams } from 'ag-grid-community'
import { DisplayValue } from '@/service-design-system'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { EmailDigestStore as EmailDigestStoreClass } from '@/src/stores/EmailDigestStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { EmailDigestActionsMenuCellRenderer } from './EmailDigestActionsMenuCellRenderer'
import { EmailDigestFrequencyCellRenderer } from './EmailDigestFrequencyCellRenderer'
import { EmailDigestStatusCellRenderer } from './EmailDigestStatusCellRenderer'
import type { EmailDigestSchedulerColDef } from './schemas'

/**
 * Creates column definitions for the email digest schedulers grid.
 * Note: The headerName property is automatically set via
 * EmailDigestStore.processColumnDefinitions().
 */
export function createColumnDefinitions(
  t: UseTypedI18n['t'],
  emailDigestStore?: EmailDigestStore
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
      lockPinned: true
    },
    {
      field: 'frequency',
      pinned: null,
      lockPinned: true,
      flex: 1.5,
      cellRenderer: EmailDigestFrequencyCellRenderer,
      tooltipValueGetter: params => {
        if (!params.data) return ''
        return params.data.formatFrequencyLabel(t)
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
      field: 'organizationIds',
      pinned: null,
      lockPinned: true,
      flex: 2,
      cellRenderer: (
        params: ICellRendererParams<EmailDigestSchedulerEntity>
      ) => {
        return (
          <OrganizationIdsRenderer
            ids={params.data?.organizationIds}
            maxVisible={1}
          />
        )
      },
      tooltipValueGetter: params => {
        const ids = params.data?.organizationIds ?? []
        if (!ids.length) return undefined
        const organizationById = emailDigestStore?.organizationById
        const names = ids.map(
          id => organizationById?.get(id)?.name.trim() || id
        )
        return names.join(', ')
      }
    },
    {
      field: 'nextSendDate',
      pinned: null,
      lockPinned: true,
      flex: 2,
      // Set default sort direction - this is extracted by BaseDataGridStore and sent to backend
      sort: 'asc',
      sortIndex: 0, // Ensure this is the primary sort column on initial load
      // Use valueGetter + cellRenderer instead of valueFormatter becaus we need to:
      // 1. Sort/filter by the raw ISO date string (nextSendDate) - BACKEND HANDLES SORTING
      // 2. Display the formatted date string (nextSendDateDisplay)
      // valueFormatter would format the field value itself, preventing proper sorting
      valueGetter: params => {
        // Return ISO date string or null so the comparator can sort nulls last
        return params.data?.nextSendDate ?? null
      },
      // Comparator for client-side operations (fallback only - server-side sorting is primary)
      comparator: (valueA, valueB) => {
        // Sort null/undefined values last
        if (valueA == null && valueB == null) return 0
        if (valueA == null) return 1
        if (valueB == null) return -1
        // Both values are strings (ISO dates), compare lexicographically
        return valueA.localeCompare(valueB)
      },
      cellRenderer: (
        params: ICellRendererParams<EmailDigestSchedulerEntity>
      ) => {
        // Display empty state when inactive or in error, otherwise display formatted date with fallback for empty values
        const value =
          params.data?.displayStatus === 'inactive' ||
          params.data?.displayStatus === 'error'
            ? undefined
            : params.data?.nextSendDateDisplay
        return <DisplayValue value={value} />
      },
      tooltipValueGetter: params =>
        params.data?.displayStatus === 'inactive' ||
        params.data?.displayStatus === 'error' ||
        !params.data?.nextSendDateDisplay
          ? t('routes.emailDigest.columns.nextSendDateUnavailable')
          : params.data.nextSendDateDisplay
    },
    {
      field: 'status',
      pinned: null,
      lockPinned: true,
      flex: 1,
      width: 128,
      minWidth: 128,
      cellRenderer: EmailDigestStatusCellRenderer,
      tooltipValueGetter: params => {
        const status = params.data?.displayStatus
        if (!status) return ''
        // Use entity's displayStatus which accounts for delivery failures
        return t(`routes.emailDigest.status.${status}`)
      }
    }
  ]

  // Add actions column if store is provided
  if (emailDigestStore) {
    columnDefs.push({
      ...actionsColumn<EmailDigestSchedulerEntity>({
        t,
        // Type assertion needed: actionsColumn expects standard ICellRendererParams,
        // but our renderer requires additional { store } param passed via cellRendererParams
        cellRenderer: EmailDigestActionsMenuCellRenderer as (
          params: ICellRendererParams<EmailDigestSchedulerEntity>
        ) => unknown,
        overrides: {
          cellRendererParams: {
            store: emailDigestStore
          }
        }
      })
    })
  }

  return EmailDigestStoreClass.processColumnDefinitions(columnDefs, t)
}
