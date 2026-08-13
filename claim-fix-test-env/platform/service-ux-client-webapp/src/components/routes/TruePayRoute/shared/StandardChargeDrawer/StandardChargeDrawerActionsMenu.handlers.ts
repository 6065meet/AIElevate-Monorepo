import { action } from 'mobx'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { shareLink } from '@/src/utils/shareLink'
import { createHandleDelete } from '../standardChargeHandlers'
import {
  buildStandardChargeUrl,
  showMissingContractError
} from './StandardChargeDrawerActionsMenu.utils'

/**
 * Handler for share action
 */
export const handleShare = (
  charge: ContractChargeEntity,
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  isAllStandardChargesView: boolean
) =>
  action(() => {
    const contractId = chargesStore.contractId ?? charge.contractId

    if (!isAllStandardChargesView && !contractId) {
      showMissingContractError(
        chargesStore,
        chargesStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.missingContractToast.title'
        ),
        chargesStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.missingContractToast.description'
        )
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
      successTitle: chargesStore.t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.successToast.title'
      ),
      errorTitle: chargesStore.t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.errorToast.title'
      ),
      errorDescription: chargesStore.t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.errorToast.description'
      ),
      errorTextFieldLabel: chargesStore.t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.errorToast.textfield.label'
      )
    })
  })

/**
 * Handler for duplicate action
 * Navigates to the duplicate route - the drawer will handle entering duplicate mode
 */
export const handleDuplicate = (
  charge: ContractChargeEntity,
  chargesStore: ContractChargesStore | AllStandardChargesStore
) =>
  action(() => {
    const contractId = chargesStore.contractId ?? charge.contractId

    if (!contractId) {
      showMissingContractError(
        chargesStore,
        chargesStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateMissingContractError'
        ),
        chargesStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateMissingContractErrorDescription'
        )
      )
      return
    }

    // Just navigate - the drawer will handle entering duplicate mode
    chargesStore.ui.navigate({
      to: ROUTES.TRUE_PAY_DUPLICATE_STANDARD_CHARGE,
      params: { contractId, standardChargeId: charge.id }
    })
  })

/**
 * Handler for go to contract action
 */
export const handleGoToContract = action(
  (
    charge: ContractChargeEntity,
    chargesStore: ContractChargesStore | AllStandardChargesStore
  ) => {
    const contractId = charge.contractId

    if (!contractId) {
      showMissingContractError(
        chargesStore,
        chargesStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.missingContractToast.title'
        ),
        chargesStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.missingContractToast.description'
        )
      )
      return
    }

    chargesStore.ui.navigate({
      to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
      params: { contractId }
    })
  }
)

/**
 * Handler for delete action
 */
export const handleDelete = action(
  (
    charge: ContractChargeEntity,
    chargesStore: ContractChargesStore | AllStandardChargesStore,
    drawerStore: DrawerStore<ContractChargeEntity>
  ) => {
    createHandleDelete(chargesStore, () => {
      // Close the drawer after successful deletion
      if (drawerStore.closeRoute) {
        drawerStore.setData(null)
        drawerStore.ui.navigate({ to: drawerStore.closeRoute })
      }
    })(charge)
  }
)
