import type { ICellRendererParams } from 'ag-grid-community'
import { DisplayValue } from '@/service-design-system'
import {
  multiTagColumn,
  type TagItem
} from '@/src/components/ui/DataGridMultiTagCell'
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
      field: 'description',
      flex: 3,
      ...cellTextMode('ellipsis'),
      tooltipField: 'description',
      pinned: null
    },
    {
      field: 'frequency',
      pinned: null,
      flex: 1.5,
      cellRenderer: EmailDigestFrequencyCellRenderer,
      tooltipValueGetter: params => {
        if (!params.data) return ''
        return params.data.formatFrequencyLabel(t)
      }
    },
    {
      field: 'timezone',
      flex: 1.2,
      hide: true,
      ...cellTextMode('ellipsis'),
      valueGetter: params => params.data?.timezone ?? '',
      cellRenderer: (
        params: ICellRendererParams<EmailDigestSchedulerEntity>
      ) => {
        return <DisplayValue value={params.data?.timezone} />
      }
    },
    {
      field: 'recipientsCount',
      pinned: null,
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
      // Resolve org names from the store (reactive: the helper's cell renderer
      // is an observer, so names fill in once organizations load). `field` is
      // re-asserted because EmailDigestSchedulerColDef narrows it to a union.
      ...multiTagColumn<EmailDigestSchedulerEntity, TagItem>({
        field: 'organizationIds',
        getItems: data =>
          data.organizationIds.map(id => ({
            label:
              emailDigestStore?.organizationById?.get(id)?.name?.trim() ?? id,
            variant: 'light',
            // Show the full name in the tooltip (no truncation).
            tooltipMaxWidth: null
          })),
        colDef: { pinned: null, flex: 2 }
      }),
      field: 'organizationIds'
    },
    {
      field: 'nextSendDate',
      pinned: null,
      flex: 2,
      // Set default sort direction - this is extracted by BaseDataGridStore and sent to backend
      sort: 'asc',
      sortIndex: 0, // Ensure this is the primary sort column on initial load
      // Use valueGetter + cellRenderer instead of valueFormatter becaus we need to:
      // 1. Sort/filter by the raw ISO date string (nextSendDate) - BACKEND HANDLES SORTING
      // 2. Display the formatted date string (nextSendDateDisplay)
      // valueFormatter would format the field value itself, preventing proper sorting
      valueGetter: params => {
        // Return null when the date is intentionally hidden to keep fallback sort behavior aligned with display logic.
        if (
          params.data?.displayStatus === 'inactive' ||
          params.data?.displayStatus === 'error'
        ) {
          return null
        }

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
        // Display empty state when inactive or in error, otherwise display formatted datetime with timezone
        const value =
          params.data?.displayStatus === 'inactive' ||
          params.data?.displayStatus === 'error'
            ? undefined
            : params.data?.nextSendDateTimeDisplay
        return <DisplayValue value={value} />
      },
      tooltipValueGetter: params =>
        params.data?.displayStatus === 'inactive' ||
        params.data?.displayStatus === 'error' ||
        !params.data?.nextSendDateTimeDisplay
          ? t('routes.emailDigest.columns.nextSendDateUnavailable')
          : params.data.nextSendDateTimeDisplay
    },
    {
      field: 'status',
      pinned: null,
      flex: 1,
      width: 128,
      minWidth: 128,
      // Tooltip lives on the CELL (house convention): hover via ag-grid,
      // keyboard focus via the DataGrid focus tooltip — the old in-badge
      // trigger was unreachable by keyboard.
      tooltipValueGetter: params =>
        params.data?.displayStatus === 'error'
          ? params.data.getErrorTooltipMessage(t)
          : undefined,
      cellRenderer: EmailDigestStatusCellRenderer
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
