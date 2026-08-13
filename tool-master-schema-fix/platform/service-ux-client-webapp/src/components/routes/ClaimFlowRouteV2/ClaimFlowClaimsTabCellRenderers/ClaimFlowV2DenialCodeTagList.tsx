import { DenialCodes } from '@/service-design-system'

interface ClaimFlowV2DenialCodeTagItem {
  code: string
  label: string
}

interface ClaimFlowV2DenialCodeTagListProps {
  items: readonly ClaimFlowV2DenialCodeTagItem[]
  ariaLabel: string
}

/**
 * Renders a list of denial code tags as a static (non-interactive) group, for
 * embedding inside already-interactive hosts like BasicPicker filter options.
 */
export function ClaimFlowV2DenialCodeTagList({
  items,
  ariaLabel
}: ClaimFlowV2DenialCodeTagListProps) {
  if (items.length === 0) {
    return null
  }

  return (
    <DenialCodes
      isInteractive={false}
      aria-label={ariaLabel}
      items={items.map(item => ({
        id: item.code,
        code: item.label
      }))}
    />
  )
}
