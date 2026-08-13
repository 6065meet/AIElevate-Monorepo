import { TestSelectors } from '@/library-common-resources/testing'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { DenialCodes, DisplayValue } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE =
  'routes.claimFlow.2.claimDetails.tabs.details.cards.information' as const

interface ClaimFlowDenialCodeTagsWithTooltipProps {
  items: readonly CommonDomain.DenialCodeItem[]
}

/**
 * Renders the claim/encounter denial codes as a single arrow-navigable group.
 *
 * Each visible tag exposes its description through the design-system DenialCodes
 * tooltip (hover and keyboard focus); codes beyond the limit collapse into a
 * "+N" overflow tooltip listing the remainder. Duplicate codes show a "(n)"
 * count inside the tag. Tag colour and the overflow wording are owned by
 * DenialCodes (the latter via the design-system translation context).
 */
export function ClaimFlowDenialCodeTagsWithTooltip({
  items
}: ClaimFlowDenialCodeTagsWithTooltipProps) {
  const { t } = useTypedI18n()

  if (items.length === 0) {
    return <DisplayValue />
  }

  return (
    <DenialCodes
      items={items}
      maxVisible="auto"
      aria-label={t(`${TRANS_BASE}.denialCodesGroupAriaLabel`)}
      testIdKey={
        TestSelectors.webapp.ClaimFlowClaimDetailCardsSelectors
          .informationDenialCodesKey
      }
    />
  )
}
