import type { CustomCellRendererProps } from 'ag-grid-react'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'
import DenialCode from '../DenialCode'

/**
 * DenialCodesRenderer - Displays denial codes as tags/pills with overflow handling
 * Shows up to 2 codes with "+N" indicator for additional codes
 */
export function DenialCodesRenderer({
  data
}: CustomCellRendererProps<ClaimSummaryEntity>) {
  if (!data) return null

  const codes = data.denialCodes
  if (!codes || codes.length === 0) return null

  const displayCodes = codes.slice(0, 2)
  const remainingCount = codes.length - 2

  return (
    <div className="flex items-center h-full scale-[85%] origin-left">
      {displayCodes.map((code: string, index: number) => (
        <DenialCode key={`${index}-${code}`} value={code} size="sm" />
      ))}
      {remainingCount > 0 && <span>+{remainingCount}</span>}
    </div>
  )
}
