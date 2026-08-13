import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { StandardChargeDrawerTab } from './StandardChargeDrawerLayout.constants'

/**
 * Result type for useDrawerStore hook
 */
export interface UseDrawerStoreResult {
  drawerStore: DrawerStore<ContractChargeEntity>
  isContractContext: boolean
  DRAWER_TABS: StandardChargeDrawerTab[]
}

/**
 * Result type for useChargesStore hook
 */
export interface UseChargesStoreResult {
  chargesStore: ContractChargesStore | AllStandardChargesStore | null
}
