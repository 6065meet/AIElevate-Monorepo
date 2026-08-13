import { action } from 'mobx'
import type { Key } from 'react'
import type {
  ClaimFlowClaimDetailsRouteStore,
  ClaimFlowClaimDetailsTabId
} from '@/src/stores/ClaimFlowClaimDetailsRouteStore'

const CLAIM_FLOW_CLAIM_DETAILS_TABS: ClaimFlowClaimDetailsTabId[] = [
  'details',
  'services',
  'files'
]

function isClaimFlowClaimDetailsTabId(
  value: string
): value is ClaimFlowClaimDetailsTabId {
  return CLAIM_FLOW_CLAIM_DETAILS_TABS.some(tab => tab === value)
}

/**
 * Handles claim details tab changes.
 */
export function handleTabChange(store: ClaimFlowClaimDetailsRouteStore) {
  return action((key: Key): void => {
    const selectedTab = String(key)

    if (!isClaimFlowClaimDetailsTabId(selectedTab)) return

    store.navigateToTab(selectedTab)
  })
}

/**
 * Handles navigation to service details from service rows.
 */
export function handleServiceRowClick(store: ClaimFlowClaimDetailsRouteStore) {
  return action((serviceId: string): void => {
    store.navigateToService(serviceId)
  })
}

/**
 * Handles Services-tab denied-only toggle changes.
 */
export function handleDeniedServicesOnlyToggleChange(
  store: ClaimFlowClaimDetailsRouteStore
) {
  return action((isSelected: boolean): void => {
    store.setShowDeniedServicesOnly(isSelected)
  })
}

/**
 * Handles Services-tab ActionCard selection.
 */
export function handleServiceCardClick(store: ClaimFlowClaimDetailsRouteStore) {
  return action((serviceId: string): void => {
    store.navigateToService(serviceId)
  })
}
