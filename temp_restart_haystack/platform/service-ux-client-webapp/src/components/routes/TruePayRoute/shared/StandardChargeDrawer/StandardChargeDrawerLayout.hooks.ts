import { useParams } from '@tanstack/react-router'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { useStores } from '@/src/hooks/useStores'
import {
  ALL_CHARGES_DRAWER_TABS,
  CONTRACT_DRAWER_TABS
} from './StandardChargeDrawerLayout.constants'
import type {
  UseChargesStoreResult,
  UseDrawerStoreResult
} from './StandardChargeDrawerLayout.types'

/**
 * Hook to get the drawer store from either contract or all charges context
 */
export function useDrawerStore(
  contractId: string | undefined
): UseDrawerStoreResult {
  const { contractsStore, allStandardChargesStore } = useStores()

  const isContractContext = isDefined(contractId)
  const drawerStore = isContractContext
    ? contractsStore.getChargesStore(contractId).drawerStore
    : allStandardChargesStore.drawerStore

  const DRAWER_TABS = isContractContext
    ? CONTRACT_DRAWER_TABS
    : ALL_CHARGES_DRAWER_TABS

  return { drawerStore, isContractContext, DRAWER_TABS }
}

/**
 * Hook to get the appropriate charges store based on route context
 * Auto-detects whether to use contract or all charges store based on the current route
 * Uses the route params as the source of truth - if there's a contractId in the route, we're in contract context
 */
export function useChargesStore(): UseChargesStoreResult {
  const { contractsStore, allStandardChargesStore } = useStores()
  const params = useParams({ strict: false })

  // Use the route params to determine context - this is the source of truth
  const contractId = params.contractId as string | undefined
  const isContractContext = isDefined(contractId)

  const contractChargesStore = contractId
    ? contractsStore.getChargesStore(contractId)
    : null

  const chargesStore = isContractContext
    ? contractChargesStore
    : allStandardChargesStore

  return { chargesStore }
}
