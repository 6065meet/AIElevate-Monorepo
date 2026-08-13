import type { ITooltipParams } from 'ag-grid-community'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import {
  DenialCodesTooltipContent,
  TooltipSurface
} from '@/service-design-system'

function isDenialCodeItem(
  value: unknown
): value is CommonDomain.DenialCodeItem {
  return (
    value !== null &&
    typeof value === 'object' &&
    'code' in value &&
    typeof value.code === 'string' &&
    'count' in value &&
    typeof value.count === 'number'
  )
}

/**
 * Extracts the rich `denialCodeItems` (codes, counts and descriptions) from an
 * unknown row entity.
 */
function extractDenialCodeItems(data: unknown): CommonDomain.DenialCodeItem[] {
  if (data === null || typeof data !== 'object') {
    return []
  }

  if ('denialCodeItems' in data) {
    const value = data.denialCodeItems
    if (Array.isArray(value)) {
      return value.filter(isDenialCodeItem)
    }
  }

  return []
}

/**
 * ag-grid tooltip for denial-code columns: the design-system denial-codes
 * tooltip content (the same component the "+N" overflow tooltip renders) on the
 * design-system tooltip surface. Wired through the column definition's
 * `tooltipComponent`, so the non-interactive cell content still exposes every
 * code on hover — descriptions included whenever the row data carries them.
 */
export function ClaimFlowV2DenialCodesGridTooltip(params: ITooltipParams) {
  const items = extractDenialCodeItems(params.data)

  if (items.length === 0) {
    return null
  }

  return (
    <TooltipSurface>
      <DenialCodesTooltipContent items={items} />
    </TooltipSurface>
  )
}
