import type { CustomCellRendererProps } from 'ag-grid-react'
import { Tooltip, TooltipTrigger } from '@/service-design-system'
import { DataGridCellContent } from '@/src/components/ui/DataGridCellContent'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'
import { countAndSortDenialCodes } from '@/src/helpers/denialCodes'
import DenialCode from '../DenialCode'

/**
 * DenialCodesCell - Displays denial codes with counts for duplicates and a tooltip showing all codes
 * Sorts codes by count descending, then alphabetically by code
 */
export function DenialCodesCell({
  data
}: CustomCellRendererProps<ClaimSummaryEntity>) {
  if (!data) return null

  const codes = data.denialCodes
  if (!codes || codes.length === 0) return null

  // Count and sort denial codes
  const sortedCodes = countAndSortDenialCodes(codes)

  const displayCodes = sortedCodes.slice(0, 2)
  const remainingCount = sortedCodes.length - 2

  return (
    <DataGridCellContent verticalAlignment="middle">
      <TooltipTrigger>
        <div className="flex items-center h-full w-full cursor-default">
          {displayCodes.map(({ code, count }) => (
            <DenialCode key={code} value={code} count={count} size="xs" />
          ))}
          {remainingCount > 0 && <span>+{remainingCount}</span>}
        </div>
        <Tooltip className="p-3">
          <div className="flex flex-wrap max-w-[300px] gap-2">
            {sortedCodes.map(({ code, count }) => (
              <div
                key={code}
                className="whitespace-nowrap text-center px-2 py-1 rounded-[2px] text-[14px] font-semibold text-token-error-text bg-token-error-bg"
              >
                <span className="font-bold">{code}</span>
                {count > 1 && <span className="font-normal"> ({count})</span>}
              </div>
            ))}
          </div>
        </Tooltip>
      </TooltipTrigger>
    </DataGridCellContent>
  )
}
