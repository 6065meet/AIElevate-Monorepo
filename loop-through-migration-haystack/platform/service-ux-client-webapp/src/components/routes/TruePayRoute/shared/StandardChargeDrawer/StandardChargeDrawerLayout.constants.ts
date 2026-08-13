import { ROUTES } from '@/src/routes/config/routeConstants'

export interface StandardChargeDrawerTab {
  labelKey:
    | 'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.title'
    | 'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.title'
  id: string
  route: string
}

// Tabs for contract-specific standard charges
export const CONTRACT_DRAWER_TABS: StandardChargeDrawerTab[] = [
  {
    labelKey:
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.title',
    id: 'summary',
    route: ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY
  },
  {
    labelKey:
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.title',
    id: 'top-claims',
    route: ROUTES.TRUE_PAY_STANDARD_CHARGE_TOP_CLAIMS
  }
] as const

// Tabs for all standard charges (non-contract-specific)
export const ALL_CHARGES_DRAWER_TABS: StandardChargeDrawerTab[] = [
  {
    labelKey:
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.title',
    id: 'summary',
    route: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY
  },
  {
    labelKey:
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.title',
    id: 'top-claims',
    route: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_TOP_CLAIMS
  }
] as const
