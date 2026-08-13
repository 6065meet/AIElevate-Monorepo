import { useContext, useMemo } from 'react'
import { AllStandardChargesDrawerContext } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/AllStandardChargesRouteRouter'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useStores } from '@/src/hooks/useStores'
import { StandardChargesDrawerContext } from '@/src/routes/true-pay/contract-details/$contractId/standard-charges/route.lazy'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import {
  ALL_CHARGES_DRAWER_TABS,
  CONTRACT_DRAWER_TABS,
  type StandardChargeDrawerTab
} from './StandardChargeDrawerLayout.constants'

interface UseDrawerStoreResult {
  drawerStore: DrawerStore<ContractChargeEntity>
  isContractContext: boolean
  DRAWER_TABS: StandardChargeDrawerTab[]
}

/**
 * Hook to get the drawer store from either contract or all charges context
 */
export function useDrawerStore(): UseDrawerStoreResult {
  const contractDrawerContext = useContext(StandardChargesDrawerContext)
  const allChargesDrawerContext = useContext(AllStandardChargesDrawerContext)
  const drawerStore = contractDrawerContext || allChargesDrawerContext

  if (!drawerStore) {
    throw new Error(
      'StandardChargeDrawerLayout must be used within a StandardChargesDrawerContext or AllStandardChargesDrawerContext'
    )
  }

  const isContractContext = !!contractDrawerContext
  const DRAWER_TABS = isContractContext
    ? CONTRACT_DRAWER_TABS
    : ALL_CHARGES_DRAWER_TABS

  return { drawerStore, isContractContext, DRAWER_TABS }
}

interface UseChargesStoreResult {
  chargesStore: ContractChargesStore | AllStandardChargesStore | null
  isEditMode: boolean
  isCreateMode: boolean
  isDuplicateMode: boolean
}

/**
 * Hook to get the appropriate charges store based on context
 */
export function useChargesStore(
  contractId: string | undefined,
  isContractContext: boolean
): UseChargesStoreResult {
  const { contractsStore, allStandardChargesStore } = useStores()

  const contractChargesStore = contractId
    ? contractsStore.getChargesStore(contractId)
    : null

  const chargesStore = isContractContext
    ? contractChargesStore
    : allStandardChargesStore

  const isEditMode = chargesStore?.isEditMode ?? false
  const isCreateMode = chargesStore?.isCreateMode ?? false
  const isDuplicateMode = chargesStore?.isDuplicateMode ?? false

  return { chargesStore, isEditMode, isCreateMode, isDuplicateMode }
}

/**
 * Hook to get the selected tab based on current pathname
 */
export function useSelectedTab(pathname: string): string {
  return useMemo(() => {
    if (pathname.includes('/summary')) return 'summary'
    if (pathname.includes('/top-claims')) return 'top-claims'
    return 'summary'
  }, [pathname])
}

/**
 * Hook to determine if navigation should be blocked
 */
export function useNavigationBlocker(
  chargesStore: ContractChargesStore | AllStandardChargesStore | null
) {
  const shouldBlockNavigation = () => {
    if (!chargesStore) return false

    // Block navigation if in edit mode with unsaved changes
    if (chargesStore.isEditMode && chargesStore.hasUnsavedChanges) {
      return true
    }

    // Block navigation if in create mode with any values entered
    if (chargesStore.isCreateMode && chargesStore.hasAnyValuesInCreateMode) {
      return true
    }

    return false
  }

  const handleLeave = () => {
    if (chargesStore) {
      chargesStore.exitEditMode()
    }
  }

  return { shouldBlockNavigation, handleLeave }
}
