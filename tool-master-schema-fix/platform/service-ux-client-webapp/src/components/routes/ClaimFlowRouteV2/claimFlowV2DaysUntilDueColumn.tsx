import type { ColDef } from 'ag-grid-community'
import { TestSelectors } from '@/library-common-resources/testing'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import { headerWithInfoColumn } from '@/src/utils/agGridHeaderInfoColumn'
import { ClaimFlowV2DaysUntilDueHeaderInfo } from './ClaimFlowV2DaysUntilDueHeaderInfo'

/**
 * Shared header configuration that attaches the Days Until Due info tooltip
 * and column width to the column header. Spread into the daysUntilDue ColDef
 * of each claim flow v2 grid (claims, encounters, services, encounter claims)
 * so the legend and sizing stay identical everywhere the column appears.
 */
export const claimFlowV2DaysUntilDueHeaderProps: Pick<
  ColDef,
  'headerComponentParams' | 'suppressHeaderKeyboardEvent' | 'minWidth'
> = {
  ...headerWithInfoColumn({
    infoContent: <ClaimFlowV2DaysUntilDueHeaderInfo />,
    infoTestIdKey: formatTestIdKey(
      TestSelectors.webapp.DataGridColumnHeaderInfoSelectors.tooltipKeyFormat,
      { field: 'daysUntilDue' }
    )
  }),
  // Sized for the longest value the column can render — the timer icon plus
  // "Expired 999 days ago" — so past-due rows never ellipsize.
  minWidth: 250
}
