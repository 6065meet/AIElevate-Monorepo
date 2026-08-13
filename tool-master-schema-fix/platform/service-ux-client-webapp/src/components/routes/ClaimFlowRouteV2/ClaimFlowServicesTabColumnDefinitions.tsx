import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { getClaimFlowV2ServiceAppealStatusLabelFromValue } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2ServiceAppealStatus'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import type { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ClaimFlowServicesV2Store } from '@/src/stores/ClaimFlowServicesV2Store'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import {
  renderCurrencyCell,
  renderDaysUntilDueTooltip
} from '@/src/utils/agGridCellFormatters'
import {
  cellTextMode,
  ID_COLUMN_PROPS,
  MONOSPACE_COLUMN_PROPS
} from '@/src/utils/agGridCellTextMode'
import { payerIconColumnSizing } from '@/src/utils/agGridPayerColumn'
import { ClaimFlowServicesActionsMenuCellRenderer } from './ClaimFlowServicesActionsMenuCellRenderer'
import type { ClaimFlowServicesV2ColDef } from './ClaimFlowServicesTab.schemas'
import {
  ClaimFlowV2ServiceAppealStatusCellRenderer,
  ClaimFlowV2ServiceDaysUntilDueCellRenderer,
  ClaimFlowV2ServicePayerCellRenderer
} from './ClaimFlowServicesTabCellRenderers'
import { ClaimFlowV2DenialCodesCellRenderer } from './ClaimFlowV2CellRenderers/ClaimFlowV2DenialCodesCellRenderer'
import { ClaimFlowV2DenialCodesGridTooltip } from './ClaimFlowV2CellRenderers/ClaimFlowV2DenialCodesGridTooltip'
import { ClaimFlowV2PotentialAmountCellRenderer } from './ClaimFlowV2CellRenderers/ClaimFlowV2PotentialAmountCellRenderer'
import { claimFlowV2DaysUntilDueHeaderProps } from './claimFlowV2DaysUntilDueColumn'
import { claimFlowV2PotentialAmountHeaderProps } from './claimFlowV2PotentialAmountColumn'

export const createColumnDefinitions = (
  t: UseTypedI18n['t']
): ColDef<ClaimFlowV2ServiceEntity>[] => {
  const columnDefs: ClaimFlowServicesV2ColDef[] = [
    // Default-visible columns, ordered to match the Figma column manager.
    {
      field: 'procedureCode',
      minWidth: 150,
      pinned: 'left',
      ...MONOSPACE_COLUMN_PROPS,
      tooltipField: 'procedureCode'
    },
    {
      field: 'procedureType',
      minWidth: 150,
      pinned: 'left',
      ...cellTextMode('ellipsis'),
      tooltipField: 'procedureType'
    },
    {
      field: 'description',
      flex: 2,
      minWidth: 200,
      ...cellTextMode('ellipsis'),
      tooltipField: 'description'
    },
    {
      // Renders the service's denial codes (the union of CARC and RARC) via the
      // shared denial codes component, matching the claims/encounters lists. Reads
      // `denialCodeItems` off the row; descriptions surface in the tooltip.
      field: 'denialCodes',
      minWidth: 200,
      cellRenderer: ClaimFlowV2DenialCodesCellRenderer,
      tooltipValueGetter: params =>
        params.data?.denialCodeItems.map(item => item.code).join(', ') ?? '',
      tooltipComponent: ClaimFlowV2DenialCodesGridTooltip
    },
    {
      field: 'daysUntilDue',
      // Default sort: surface the most urgent services first (soonest due date).
      sort: 'asc',
      ...claimFlowV2DaysUntilDueHeaderProps,
      cellRenderer: ClaimFlowV2ServiceDaysUntilDueCellRenderer,
      tooltipValueGetter: params => renderDaysUntilDueTooltip(params.value, t)
    },
    {
      field: 'potentialAmount',
      ...claimFlowV2PotentialAmountHeaderProps,
      cellRenderer: ClaimFlowV2PotentialAmountCellRenderer,
      tooltipValueGetter: params => renderCurrencyCell(params.value, t)
    },
    {
      field: 'appealStatus',
      minWidth: 160,
      cellRenderer: ClaimFlowV2ServiceAppealStatusCellRenderer,
      tooltipValueGetter: params =>
        getClaimFlowV2ServiceAppealStatusLabelFromValue(t, params.value)
    },
    // Hidden-by-default columns, ordered to match the Figma column manager.
    {
      // Part 4 scaffold: no claim_services source yet (empty until the pipeline
      // lands the field). See ServiceListItemSchema. Sortable via the guarded
      // appeal_deadline_sortable runtime field, so the header sorts safely even
      // while the column is blank.
      field: 'appealDeadline',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ServiceEntity>) => (
        <DateCellRenderer params={params} />
      ),
      tooltipField: 'appealDeadline'
    },
    {
      field: 'payer',
      ...payerIconColumnSizing<ClaimFlowV2ServiceEntity>(),
      hide: true,
      cellRenderer: ClaimFlowV2ServicePayerCellRenderer,
      tooltipField: 'payer'
    },
    {
      field: 'patientName',
      minWidth: 180,
      hide: true,
      ...cellTextMode('ellipsis'),
      tooltipField: 'patientName'
    },
    {
      field: 'patientId',
      minWidth: 150,
      hide: true,
      ...ID_COLUMN_PROPS,
      tooltipField: 'patientId'
    },
    {
      // Part 4 scaffold: no claim_services source yet.
      field: 'providerNpi',
      minWidth: 150,
      hide: true,
      ...ID_COLUMN_PROPS,
      tooltipField: 'providerNpi'
    },
    {
      field: 'billedAmount',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ServiceEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => renderCurrencyCell(params.value, t)
    },
    {
      field: 'paidAmount',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ServiceEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => renderCurrencyCell(params.value, t)
    },
    {
      field: 'deniedAmount',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ServiceEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => renderCurrencyCell(params.value, t)
    },
    {
      field: 'allowedAmount',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ServiceEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => renderCurrencyCell(params.value, t)
    },
    {
      field: 'lastUpdated',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ServiceEntity>) => (
        <DateCellRenderer params={params} />
      ),
      tooltipField: 'lastUpdated'
    },
    {
      field: 'serviceStart',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ServiceEntity>) => (
        <DateCellRenderer params={params} />
      ),
      tooltipField: 'serviceStart'
    },
    {
      field: 'serviceEnd',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ServiceEntity>) => (
        <DateCellRenderer params={params} />
      ),
      tooltipField: 'serviceEnd'
    },
    // Columns not in the Figma column manager, kept until design confirms.
    {
      field: 'id',
      flex: 1,
      minWidth: 150,
      hide: true,
      ...ID_COLUMN_PROPS,
      tooltipField: 'id'
    },
    {
      field: 'claimId',
      minWidth: 150,
      hide: true,
      ...ID_COLUMN_PROPS,
      tooltipField: 'claimId'
    },
    {
      field: 'encounterId',
      minWidth: 150,
      hide: true,
      ...ID_COLUMN_PROPS,
      tooltipField: 'encounterId'
    },
    {
      field: 'organizationName',
      minWidth: 200,
      hide: true,
      ...cellTextMode('ellipsis'),
      tooltipField: 'organizationName'
    },
    {
      ...actionsColumn<ClaimFlowV2ServiceEntity>({
        t,
        cellRenderer: ClaimFlowServicesActionsMenuCellRenderer
      })
    }
  ]

  return ClaimFlowServicesV2Store.processColumnDefinitions(columnDefs, t)
}
