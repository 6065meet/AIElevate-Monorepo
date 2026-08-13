import { action } from 'mobx'
import { ROUTES } from '@/src/config/routeConstants'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { shareLink } from '@/src/utils/shareLink'
import { createHandleDelete } from '../standardChargeHandlers'
import {
  buildStandardChargeUrl,
  showMissingContractError
} from './StandardChargeDrawerActionsMenu.utils'

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId' as const
const TRANS_BASE_SHARE = `${TRANS_BASE}.share` as const
const TRANS_BASE_MESSAGES = `${TRANS_BASE}.messages` as const
/**
 * Handler for share action
 */
export const handleShare = (
  charge: ContractChargeEntity,
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  isAllStandardChargesView: boolean
) =>
  action(() => {
    // Get contractId: for ContractChargesStore use store's contractId, for AllStandardChargesStore use charge's contractId
    const contractId =
      'contractId' in chargesStore &&
      typeof chargesStore.contractId === 'string'
        ? chargesStore.contractId
        : charge.contractId

    if (!isAllStandardChargesView && !contractId) {
      showMissingContractError(
        chargesStore,
        chargesStore.t(`${TRANS_BASE_SHARE}.missingContractToast.title`),
        chargesStore.t(`${TRANS_BASE_SHARE}.missingContractToast.description`)
      )
      return
    }

    const url = buildStandardChargeUrl(
      charge.id,
      contractId,
      isAllStandardChargesView,
      chargesStore
    )

    shareLink({
      url,
      toast: chargesStore.ui.toast,
      successTitle: chargesStore.t(`${TRANS_BASE_SHARE}.successToast.title`),
      errorTitle: chargesStore.t(`${TRANS_BASE_SHARE}.errorToast.title`),
      errorDescription: chargesStore.t(
        `${TRANS_BASE_SHARE}.errorToast.description`
      ),
      errorTextFieldLabel: chargesStore.t(
        `${TRANS_BASE_SHARE}.errorToast.textfield.label`
      )
    })
  })

/**
 * Handler for duplicate action
 * Navigates to the duplicate route - the drawer will handle entering duplicate mode
 * @param returnToTab - The tab to return to after cancel/save (e.g., 'summary', 'top-claims')
 */
export const handleDuplicate = (
  charge: ContractChargeEntity,
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  returnToTab?: 'summary' | 'top-claims'
) =>
  action(() => {
    // Get contractId: for ContractChargesStore use store's contractId, for AllStandardChargesStore use charge's contractId
    const contractId =
      'contractId' in chargesStore &&
      typeof chargesStore.contractId === 'string'
        ? chargesStore.contractId
        : charge.contractId

    if (!contractId) {
      showMissingContractError(
        chargesStore,
        chargesStore.t(`${TRANS_BASE_MESSAGES}.duplicateMissingContractError`),
        chargesStore.t(
          `${TRANS_BASE_MESSAGES}.duplicateMissingContractErrorDescription`
        )
      )
      return
    }

    // Just navigate - the drawer will handle entering duplicate mode
    chargesStore.ui.navigate({
      to: ROUTES.TRUE_PAY_DUPLICATE_STANDARD_CHARGE,
      params: { contractId, standardChargeId: charge.id },
      search: { returnTo: returnToTab }
    })
  })

/**
 * Handler for go to contract action
 */
export const handleGoToContract = (
  charge: ContractChargeEntity,
  chargesStore: ContractChargesStore | AllStandardChargesStore
) =>
  action(() => {
    const contractId = charge.contractId

    if (!contractId) {
      showMissingContractError(
        chargesStore,
        chargesStore.t(`${TRANS_BASE_SHARE}.missingContractToast.title`),
        chargesStore.t(`${TRANS_BASE_SHARE}.missingContractToast.description`)
      )
      return
    }

    chargesStore.ui.navigate({
      to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
      params: { contractId }
    })
  })

/**
 * Handler for delete action
 */
export const handleDelete = (
  charge: ContractChargeEntity,
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  drawerStore: DrawerStore<ContractChargeEntity>
) =>
  action(() => {
    createHandleDelete(chargesStore, () => {
      // Close the drawer after successful deletion
      if (drawerStore.closeRoute) {
        drawerStore.setData(null)
        drawerStore.ui.navigate({ to: drawerStore.closeRoute })
      }
    })(charge)
  })
