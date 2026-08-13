import type { ColDef } from 'ag-grid-community'
import { TestSelectors } from '@/library-common-resources/testing'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import { headerWithInfoColumn } from '@/src/utils/agGridHeaderInfoColumn'
import { ClaimFlowV2PotentialRevenueHeaderInfo } from './ClaimFlowV2PotentialRevenueHeaderInfo'

/**
 * Shared header configuration that attaches the Potential Revenue info tooltip
 * and column width to the column header. Spread into the potentialAmount
 * ColDef of each claim flow v2 grid (claims, encounters, services, encounter
 * claims) so the legend and sizing stay identical everywhere the column
 * appears.
 */
export const claimFlowV2PotentialAmountHeaderProps: Pick<
  ColDef,
  'headerComponentParams' | 'suppressHeaderKeyboardEvent' | 'minWidth'
> = {
  ...headerWithInfoColumn({
    infoContent: <ClaimFlowV2PotentialRevenueHeaderInfo />,
    infoTestIdKey: formatTestIdKey(
      TestSelectors.webapp.DataGridColumnHeaderInfoSelectors.tooltipKeyFormat,
      { field: 'potentialAmount' }
    )
  }),
  minWidth: 225
}
