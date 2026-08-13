/**
 * Claim Flow service documents needed card selectors.
 */

const DOCUMENTS_NEEDED_CARD_BASE = 'service-documents-needed-card' as const

export const ClaimFlowServiceDocumentsNeededCardSelectors = {
  /** Card root testIdKey */
  containerKey: DOCUMENTS_NEEDED_CARD_BASE,
  /** Document row data-testid (pair with data-testid-key for uniqueness) */
  rowBase: `${DOCUMENTS_NEEDED_CARD_BASE}-row`
} as const
