import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { getClaimFlowV2AppealStatusLabelFromValue } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2AppealStatus'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import type { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ClaimFlowClaimsV2Store } from '@/src/stores/ClaimFlowClaimsV2Store'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import {
  renderCurrencyCell,
  renderDaysUntilDueTooltip
} from '@/src/utils/agGridCellFormatters'
import { cellTextMode, ID_COLUMN_PROPS } from '@/src/utils/agGridCellTextMode'
import { payerIconColumnSizing } from '@/src/utils/agGridPayerColumn'
import { ClaimFlowClaimsActionsMenuCellRenderer } from './ClaimFlowClaimsActionsMenuCellRenderer'
import type { ClaimFlowClaimsV2ColDef } from './ClaimFlowClaimsTab.schemas'
import {
  ClaimFlowV2AppealStatusCellRenderer,
  ClaimFlowV2DaysUntilDueCellRenderer,
  ClaimFlowV2DenialCodesCellRenderer,
  ClaimFlowV2DenialCodesGridTooltip,
  ClaimFlowV2PayerCellRenderer
} from './ClaimFlowClaimsTabCellRenderers'
import { ClaimFlowV2PotentialAmountCellRenderer } from './ClaimFlowV2CellRenderers/ClaimFlowV2PotentialAmountCellRenderer'
import { claimFlowV2DaysUntilDueHeaderProps } from './claimFlowV2DaysUntilDueColumn'
import { claimFlowV2PotentialAmountHeaderProps } from './claimFlowV2PotentialAmountColumn'

export const createColumnDefinitions = (
  t: UseTypedI18n['t']
): ColDef<ClaimFlowV2ClaimEntity>[] => {
  // Keep shared column changes aligned with ClaimFlowEncounterClaimsListColumnDefinitions.tsx.
  // Encounter ID stays claims-list only because the encounter details claims grid
  // is already scoped to a single encounter.
  const columnDefs: ClaimFlowClaimsV2ColDef[] = [
    {
      field: 'id',
      flex: 1,
      minWidth: 150,
      ...ID_COLUMN_PROPS,
      valueGetter: params => params.data?.claimDisplayId ?? '',
      tooltipValueGetter: params => params.data?.claimDisplayId ?? '',
      pinned: 'left'
    },
    {
      field: 'daysUntilDue',
      sort: 'asc',
      ...claimFlowV2DaysUntilDueHeaderProps,
      cellRenderer: ClaimFlowV2DaysUntilDueCellRenderer,
      tooltipValueGetter: params => renderDaysUntilDueTooltip(params.value, t)
    },
    {
      field: 'appealDeadline',
      minWidth: 165,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ClaimEntity>) => (
        <DateCellRenderer params={params} />
      ),
      tooltipField: 'appealDeadline'
    },
    {
      field: 'payerName',
      ...payerIconColumnSizing<ClaimFlowV2ClaimEntity>(),
      cellRenderer: ClaimFlowV2PayerCellRenderer,
      tooltipField: 'payerName'
    },
    {
      field: 'dateOfService',
      minWidth: 150,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ClaimEntity>) => (
        <DateCellRenderer params={params} />
      ),
      tooltipField: 'dateOfService'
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
      cellRenderer: ClaimFlowV2AppealStatusCellRenderer,
      tooltipValueGetter: params =>
        getClaimFlowV2AppealStatusLabelFromValue(t, params.value)
    },
    {
      field: 'denialCodes',
      minWidth: 220,
      hide: true,
      cellRenderer: ClaimFlowV2DenialCodesCellRenderer,
      tooltipValueGetter: params =>
        params.data?.denialCodeItems.map(item => item.code).join(', ') ?? '',
      tooltipComponent: ClaimFlowV2DenialCodesGridTooltip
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
      field: 'sourceModifiedAt',
      minWidth: 150,
      hide: true,
      cellRenderer: (params: ICellRendererParams<ClaimFlowV2ClaimEntity>) => (
        <DateCellRenderer params={params} />
      ),
      tooltipField: 'sourceModifiedAt'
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
      ...actionsColumn<ClaimFlowV2ClaimEntity>({
        t,
        cellRenderer: ClaimFlowClaimsActionsMenuCellRenderer
      })
    }
  ]

  return ClaimFlowClaimsV2Store.processColumnDefinitions(columnDefs, t)
}
