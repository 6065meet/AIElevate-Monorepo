import { action } from 'mobx'
import type { Nullish } from '@/library-common-resources/types/helpers'
import { ROUTES } from '@/src/config/routeConstants'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.provisions.messages' as const
/**
 * Loads provision data into the drawer for editing.
 */
export function handleProvisionDrawerOnLoad(
  contractsStore: ContractsStore,
  contractId: string,
  provisionId: string,
  payerId: Nullish<string>
) {
  return action(async () => {
    const logger = contractsStore.logger

    if (!payerId) {
      logger.warn('Payer ID is missing; cannot load provision')
      return
    }

    const provisionsStore = contractsStore.getProvisionsStore(contractId)
    provisionsStore.drawerStore.setData(null)

    // Initialize the drawer form with payer ID
    provisionsStore.initializeDrawerForm(payerId)

    provisionsStore
      .loadProvisionForEdit(provisionId, provisionsStore.drawerStore)
      .catch(error => {
        logger.error('Failed to load provision for edit:', error)

        contractsStore.ui.toast({
          title: provisionsStore.t(`${TRANS_BASE}.loadError`),
          description: provisionsStore.t(`${TRANS_BASE}.loadErrorDescription`),
          variant: 'destructive'
        })
      })
  })
}

/**
 * Unloads provision data from the drawer on unmount.
 */
export function handleProvisionDrawerOnUnload(
  contractsStore: ContractsStore,
  contractId: string
) {
  return action(() => {
    const provisionsStore = contractsStore.getProvisionsStore(contractId)
    provisionsStore.drawerStore.setData(null)
    provisionsStore.resetDrawerForm()
  })
}

/**
 * Handler for saving the provision (create or update)
 */
export function handleProvisionSave(
  contractProvisionsStore: ContractProvisionsStore,
  isEditMode: boolean,
  formId: string
) {
  return action(async () => {
    const isFormValid =
      contractProvisionsStore.validateDrawerForm().length === 0

    if (!isFormValid) {
      setTimeout(() => {
        focusOnFirstInvalidControl(`#${formId}`)
      }, 0)
      return
    }

    try {
      await contractProvisionsStore.saveDrawerProvision()

      // Show success toast
      contractProvisionsStore.ui.toast({
        title: contractProvisionsStore.t(
          isEditMode
            ? `${TRANS_BASE}.updateSuccess`
            : `${TRANS_BASE}.createSuccess`
        ),
        description: contractProvisionsStore.t(
          isEditMode
            ? `${TRANS_BASE}.updateDescription`
            : `${TRANS_BASE}.createDescription`
        ),
        variant: 'success'
      })
    } catch (error) {
      // Show error toast
      contractProvisionsStore.ui.toast({
        title: contractProvisionsStore.t(
          isEditMode ? `${TRANS_BASE}.updateError` : `${TRANS_BASE}.createError`
        ),
        description:
          error instanceof Error
            ? error.message
            : contractProvisionsStore.t(
                isEditMode
                  ? `${TRANS_BASE}.updateErrorDescription`
                  : `${TRANS_BASE}.createErrorDescription`
              ),
        variant: 'destructive'
      })
      return
    }

    // success!
    // Navigate away (drawer will close via route sync, form cleanup in unmount)
    contractProvisionsStore.drawerStore.close()
  })
}

/**
 * Handler for canceling the form
 * Closes the drawer, letting the UnsavedChangesPrompt blocker handle the prompt
 */
export function handleCancel(contractProvisionsStore: ContractProvisionsStore) {
  return action(() => {
    contractProvisionsStore.drawerStore.close()
  })
}

/**
 * Handler for closing the drawer with the X button
 * Closes the drawer, letting the UnsavedChangesPrompt blocker handle the prompt
 */
export function handleClose(contractProvisionsStore: ContractProvisionsStore) {
  return action(() => {
    contractProvisionsStore.drawerStore.close()
  })
}

/**
 * Redirects to the contract provisions list view.
 */
export function redirectToContractProvisions(
  contractProvisionsStore: ContractProvisionsStore
) {
  const contractId = contractProvisionsStore.contractId

  contractProvisionsStore.ui.navigate({
    to: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS,
    params: { contractId }
  })
}
