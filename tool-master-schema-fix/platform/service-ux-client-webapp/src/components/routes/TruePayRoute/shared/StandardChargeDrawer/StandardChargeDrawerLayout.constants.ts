const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId' as const

const SUMMARY_TITLE_KEY = `${TRANS_BASE}.summary.title` as const
const TOP_CLAIMS_TITLE_KEY = `${TRANS_BASE}.topClaims.title` as const

/**
 * Standard Charge drawer tab values
 */
export type StandardChargeTab = 'summary' | 'top-claims'

export interface StandardChargeDrawerTab {
  labelKey: typeof SUMMARY_TITLE_KEY | typeof TOP_CLAIMS_TITLE_KEY
  id: StandardChargeTab
  route: string
}

// Tabs for contract-specific standard charges
export const CONTRACT_DRAWER_TABS: StandardChargeDrawerTab[] = [
  {
    labelKey: SUMMARY_TITLE_KEY,
    id: 'summary',
    route:
      '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/summary'
  },
  {
    labelKey: TOP_CLAIMS_TITLE_KEY,
    id: 'top-claims',
    route:
      '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/top-claims'
  }
] as const

// Tabs for all standard charges (non-contract-specific)
export const ALL_CHARGES_DRAWER_TABS: StandardChargeDrawerTab[] = [
  {
    labelKey: SUMMARY_TITLE_KEY,
    id: 'summary',
    route: '/true-pay/standard-charges/$standardChargeId/summary'
  },
  {
    labelKey: TOP_CLAIMS_TITLE_KEY,
    id: 'top-claims',
    route: '/true-pay/standard-charges/$standardChargeId/top-claims'
  }
] as const
