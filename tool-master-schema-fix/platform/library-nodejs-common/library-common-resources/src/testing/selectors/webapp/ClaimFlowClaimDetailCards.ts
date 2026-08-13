/**
 * Claim Flow claim detail card selectors.
 */

const CLAIM_DETAIL_CARDS_BASE = 'claim-detail' as const

export const ClaimFlowClaimDetailCardsSelectors = {
  /** Denial reasoning or approved summary card root testIdKey */
  summaryCardKey: `${CLAIM_DETAIL_CARDS_BASE}-summary-card`,
  /** Recommended actions card root testIdKey */
  recommendedActionsCardKey: `${CLAIM_DETAIL_CARDS_BASE}-recommended-actions-card`,
  /** Recommended action tooltip key format */
  recommendedActionTooltipKeyFormat: `${CLAIM_DETAIL_CARDS_BASE}-recommended-action-tooltip-{actionId}`,
  /** Recommended action row testIdKey format */
  recommendedActionRowKeyFormat: `${CLAIM_DETAIL_CARDS_BASE}-recommended-action-{actionId}`,
  /** Empty state paragraph in the denial reasoning / claim review summary card */
  summaryCardEmptyStateKey: `${CLAIM_DETAIL_CARDS_BASE}-summary-card-empty-state`,
  /** Empty state paragraph in the recommended actions card */
  recommendedActionsEmptyStateKey: `${CLAIM_DETAIL_CARDS_BASE}-recommended-actions-empty-state`,
  /** Contract value link testIdKey */
  contractLinkKey: `${CLAIM_DETAIL_CARDS_BASE}-contract-link`,
  /** Allowed amount metric action link testIdKey */
  allowedAmountLinkKey: `${CLAIM_DETAIL_CARDS_BASE}-allowed-amount-link`,
  /** Root testIdKey for the information card denial codes group */
  informationDenialCodesKey: `${CLAIM_DETAIL_CARDS_BASE}-information-denial-codes`
} as const
