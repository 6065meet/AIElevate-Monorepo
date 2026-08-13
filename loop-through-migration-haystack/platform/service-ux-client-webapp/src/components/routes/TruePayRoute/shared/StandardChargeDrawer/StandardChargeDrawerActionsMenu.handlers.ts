import type { NavigateOptions } from '@tanstack/react-router'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { useToast } from '@/src/hooks/useToast'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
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
import { handleDuplicateClick } from './StandardChargeDrawerLayout.handlers'

/**
 * Handler for share action
 */
export const handleShare = (
  charge: ContractChargeEntity,
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  isAllStandardChargesView: boolean,
  toast: ReturnType<typeof useToast>['toast'],
  t: UseTypedI18n['t']
) => {
  const contractId = chargesStore.contractId ?? charge.contractId

  if (!isAllStandardChargesView && !contractId) {
    showMissingContractError(
      toast,
      t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.missingContractToast.title'
      ),
      t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.missingContractToast.description'
      )
    )
    return
  }

  const url = buildStandardChargeUrl(
    charge.id,
    contractId,
    isAllStandardChargesView
  )

  shareLink({
    url,
    toast,
    successTitle: t(
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.successToast.title'
    ),
    errorTitle: t(
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.errorToast.title'
    ),
    errorDescription: t(
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.errorToast.description'
    ),
    errorTextFieldLabel: t(
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.errorToast.textfield.label'
    )
  })
}

/**
 * Handler for duplicate action
 */
export const handleDuplicate = (
  charge: ContractChargeEntity,
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  navigate: (options: NavigateOptions) => void,
  toast: ReturnType<typeof useToast>['toast'],
  t: UseTypedI18n['t']
) => {
  const contractId = chargesStore.contractId ?? charge.contractId

  if (!contractId) {
    showMissingContractError(
      toast,
      t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateMissingContractError'
      ),
      t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateMissingContractErrorDescription'
      )
    )
    return
  }

  handleDuplicateClick(charge, chargesStore)
  navigate({
    to: ROUTES.TRUE_PAY_DUPLICATE_STANDARD_CHARGE,
    params: { contractId, standardChargeId: charge.id }
  })
}

/**
 * Handler for go to contract action
 */
export const handleGoToContract = (
  charge: ContractChargeEntity,
  navigate: (options: NavigateOptions) => void,
  toast: ReturnType<typeof useToast>['toast'],
  t: UseTypedI18n['t']
) => {
  const contractId = charge.contractId

  if (!contractId) {
    showMissingContractError(
      toast,
      t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.missingContractToast.title'
      ),
      t(
        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.share.missingContractToast.description'
      )
    )
    return
  }

  navigate({
    to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
    params: { contractId }
  })
}

/**
 * Handler for delete action
 */
export const handleDelete = (
  charge: ContractChargeEntity,
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  drawerStore: DrawerStore<ContractChargeEntity>,
  toast: ReturnType<typeof useToast>['toast']
) => {
  createHandleDelete(chargesStore, toast, () => {
    // Close the drawer after successful deletion
    if (drawerStore.closeRoute) {
      drawerStore.setData(null)
      drawerStore.navigate({ to: drawerStore.closeRoute })
    }
  })(charge)
}
