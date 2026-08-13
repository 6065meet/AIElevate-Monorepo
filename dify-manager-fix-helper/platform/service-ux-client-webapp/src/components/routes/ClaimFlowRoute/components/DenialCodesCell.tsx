import type { CustomCellRendererProps } from 'ag-grid-react'
import { Tooltip, TooltipTrigger } from '@/service-design-system'
import { AgGridCellContent } from '@/src/components/ui/AgGridCellContent'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'
import DenialCode from '../DenialCode'

interface CodeWithCount {
  code: string
  count: number
}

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

  // Count duplicates
  const codeCountMap = new Map<string, number>()
  for (const code of codes) {
    codeCountMap.set(code, (codeCountMap.get(code) || 0) + 1)
  }

  // Convert to array and sort by count descending, then by code name
  const sortedCodes: CodeWithCount[] = Array.from(codeCountMap.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count
      }
      return a.code.localeCompare(b.code)
    })

  const displayCodes = sortedCodes.slice(0, 2)
  const remainingCount = sortedCodes.length - 2

  return (
    <AgGridCellContent verticalAlignment="middle">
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
                className="whitespace-nowrap text-center px-2 py-1 rounded-[2px] text-[14px] font-semibold text-[#DC2626] bg-[#FDF6F6] dark:text-[#FDE6E6] dark:bg-[#5F0D0D]"
              >
                <span className="font-bold">{code}</span>
                {count > 1 && <span className="font-normal"> ({count})</span>}
              </div>
            ))}
          </div>
        </Tooltip>
      </TooltipTrigger>
    </AgGridCellContent>
  )
}
