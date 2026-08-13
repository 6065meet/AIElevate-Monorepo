import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { getClaimFlowV2EncounterStatusLabelFromValue } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2EncounterStatus'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import type { ClaimFlowV2EncounterEntity } from '@/src/entities/ClaimFlowV2EncounterEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ClaimFlowEncountersV2Store } from '@/src/stores/ClaimFlowEncountersV2Store'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import {
  renderCurrencyCell,
  renderDaysUntilDueTooltip
} from '@/src/utils/agGridCellFormatters'
import { cellTextMode, ID_COLUMN_PROPS } from '@/src/utils/agGridCellTextMode'
import { payerIconColumnSizing } from '@/src/utils/agGridPayerColumn'
import { ClaimFlowEncountersActionsMenuCellRenderer } from './ClaimFlowEncountersActionsMenuCellRenderer'
import type { ClaimFlowEncountersV2ColDef } from './ClaimFlowEncountersTab.schemas'
import {
  ClaimFlowV2EncounterDaysUntilDueCellRenderer,
  ClaimFlowV2EncounterPayerCellRenderer,
  ClaimFlowV2EncounterStatusCellRenderer
} from './ClaimFlowEncountersTabCellRenderers'
import { ClaimFlowV2DenialCodesCellRenderer } from './ClaimFlowV2CellRenderers/ClaimFlowV2DenialCodesCellRenderer'
import { ClaimFlowV2DenialCodesGridTooltip } from './ClaimFlowV2CellRenderers/ClaimFlowV2DenialCodesGridTooltip'
import { ClaimFlowV2PotentialAmountCellRenderer } from './ClaimFlowV2CellRenderers/ClaimFlowV2PotentialAmountCellRenderer'
import { claimFlowV2DaysUntilDueHeaderProps } from './claimFlowV2DaysUntilDueColumn'
import { claimFlowV2PotentialAmountHeaderProps } from './claimFlowV2PotentialAmountColumn'

export const createColumnDefinitions = (
  t: UseTypedI18n['t']
): ColDef<ClaimFlowV2EncounterEntity>[] => {
  const columnDefs: ClaimFlowEncountersV2ColDef[] = [
    {
      field: 'encounterId',
      pinned: 'left',
      minWidth: 170,
      ...ID_COLUMN_PROPS,
      tooltipField: 'encounterId'
    },
    {
      field: 'payerName',
      ...payerIconColumnSizing<ClaimFlowV2EncounterEntity>(),
      cellRenderer: ClaimFlowV2EncounterPayerCellRenderer,
      tooltipField: 'payerName'
    },
    {
      field: 'dateOfService',
      minWidth: 150,
      cellRenderer: (
        params: ICellRendererParams<ClaimFlowV2EncounterEntity>
      ) => <DateCellRenderer params={params} />,
      tooltipField: 'dateOfService'
    },
    {
      field: 'daysUntilDue',
      // Default sort: surface the most urgent encounters (soonest deadline) first.
      sort: 'asc',
      ...claimFlowV2DaysUntilDueHeaderProps,
      cellRenderer: ClaimFlowV2EncounterDaysUntilDueCellRenderer,
      tooltipValueGetter: params => renderDaysUntilDueTooltip(params.value, t)
    },
    {
      field: 'potentialAmount',
      ...claimFlowV2PotentialAmountHeaderProps,
      cellRenderer: ClaimFlowV2PotentialAmountCellRenderer,
      tooltipValueGetter: params => renderCurrencyCell(params.value, t)
    },
    {
      field: 'lastUpdated',
      minWidth: 150,
      cellRenderer: (
        params: ICellRendererParams<ClaimFlowV2EncounterEntity>
      ) => <DateCellRenderer params={params} />,
      tooltipField: 'lastUpdated'
    },
    // Hidden-by-default columns follow, ordered to match the Figma column
    // manager.
    {
      field: 'appealDeadline',
      minWidth: 160,
      hide: true,
      cellRenderer: (
        params: ICellRendererParams<ClaimFlowV2EncounterEntity>
      ) => <DateCellRenderer params={params} />,
      tooltipField: 'appealDeadline'
    },
    {
      field: 'deniedServicesCount',
      minWidth: 170,
      hide: true,
      ...cellTextMode('ellipsis'),
      tooltipField: 'deniedServicesCount'
    },
    {
      field: 'servicesCount',
      minWidth: 130,
      hide: true,
      ...cellTextMode('ellipsis'),
      tooltipField: 'servicesCount'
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
    // Hide Contract Name until feature is implemented
    // {
    //   field: 'contractName',
    //   minWidth: 180,
    //   hide: true,
    //   ...cellTextMode('ellipsis'),
    //   tooltipField: 'contractName'
    // },
    {
      field: 'billedAmount',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2EncounterEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => renderCurrencyCell(params.value, t)
    },
    {
      field: 'paidAmount',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2EncounterEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => renderCurrencyCell(params.value, t)
    },
    {
      field: 'deniedAmount',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2EncounterEntity>) =>
        renderCurrencyCell(params.value, t),
      tooltipValueGetter: params => renderCurrencyCell(params.value, t)
    },
    // Columns not in the Figma column manager, kept until design confirms.
    {
      field: 'denialCodes',
      minWidth: 220,
      cellRenderer: ClaimFlowV2DenialCodesCellRenderer,
      tooltipValueGetter: params =>
        params.data?.denialCodeItems.map(item => item.code).join(', ') ?? '',
      tooltipComponent: ClaimFlowV2DenialCodesGridTooltip
    },
    {
      field: 'status',
      minWidth: 160,
      hide: true,
      cellRenderer: ClaimFlowV2EncounterStatusCellRenderer,
      tooltipValueGetter: params =>
        getClaimFlowV2EncounterStatusLabelFromValue(t, params.value)
    },
    {
      field: 'organizationName',
      minWidth: 200,
      hide: true,
      ...cellTextMode('ellipsis'),
      tooltipField: 'organizationName'
    },
    {
      ...actionsColumn<ClaimFlowV2EncounterEntity>({
        t,
        cellRenderer: ClaimFlowEncountersActionsMenuCellRenderer
      })
    }
  ]

  return ClaimFlowEncountersV2Store.processColumnDefinitions(columnDefs, t)
}
