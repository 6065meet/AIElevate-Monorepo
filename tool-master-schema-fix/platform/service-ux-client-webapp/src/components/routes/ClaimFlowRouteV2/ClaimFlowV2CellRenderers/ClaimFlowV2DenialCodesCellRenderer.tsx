import type { ICellRendererParams } from 'ag-grid-community'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { DenialCodes, DisplayValue } from '@/service-design-system'
import {
  type ClaimFlowV2DaysUntilDueRow,
  isClaimFlowV2Expired
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDue'
import { DataGridCellContent } from '@/src/components/ui/DataGridCellContent'

/** Any grid row that exposes the canonical denial-code items. */
interface DenialCodeItemsRow {
  denialCodeItems: CommonDomain.DenialCodeItem[]
}

/**
 * Shared denial-codes cell renderer for the claim-flow grids (claims,
 * encounters, services). Reads the row's `denialCodeItems` regardless of the
 * column's `field`, and dims the codes on expired rows.
 */
export function ClaimFlowV2DenialCodesCellRenderer<
  TData extends DenialCodeItemsRow & ClaimFlowV2DaysUntilDueRow
>(params: ICellRendererParams<TData>) {
  if (!params.data) {
    return null
  }

  // Codes and counts only: descriptions would switch the static group to its
  // inline tag|description layout, which belongs in the tooltip, not the cell.
  const items = params.data.denialCodeItems.map(({ code, count }) => ({
    code,
    count
  }))

  return (
    <DataGridCellContent
      verticalAlignment="middle"
      // w-full: .ag-cell is a flex container (cell-contents--middle), so without
      // an explicit width this wrapper would shrink-to-fit its content and
      // maxVisible="auto" could never observe the column growing back.
      className="min-w-0 w-full"
    >
      {items.length > 0 ? (
        // Static inside the grid cell: interactive tags would fight ag-grid's
        // cell focus and arrow-key navigation. The full list shows in the
        // column's ClaimFlowV2DenialCodesGridTooltip instead.
        <DenialCodes
          isInteractive={false}
          items={items}
          maxVisible="auto"
          // Expired rows are de-emphasised, so the code colouring goes neutral.
          dimmed={isClaimFlowV2Expired(params.data.daysUntilDue)}
        />
      ) : (
        <DisplayValue />
      )}
    </DataGridCellContent>
  )
}
