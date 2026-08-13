import { action } from 'mobx'
import type { Nullish } from '@/library-common-resources/types/helpers'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import { TRANSLATION_KEYS } from './GeneralProvisionDrawerLayout.utils'

/**
 * Prompts the user to confirm discarding unsaved changes
 * @returns Promise<boolean> - true if user confirmed to discard, false if cancelled
 */
export async function promptForUnsavedChanges(
  contractProvisionsStore: ContractProvisionsStore,
  useBackLabel = false
): Promise<boolean> {
  if (!contractProvisionsStore.drawerHasUnsavedChanges) {
    return true
  }

  const confirmed = await contractProvisionsStore.ui.showConfirm(
    contractProvisionsStore.t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE),
    {
      title: contractProvisionsStore.t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE),
      confirmLabel: contractProvisionsStore.t(
        TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD
      ),
      cancelLabel: contractProvisionsStore.t(
        useBackLabel ? TRANSLATION_KEYS.BACK : TRANSLATION_KEYS.CANCEL
      )
    }
  )

  return confirmed
}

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
          title: 'error',
          description: 'Failed to load provision (FIXME).',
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
      if (isEditMode) {
        await contractProvisionsStore.updateProvision()

        contractProvisionsStore.ui.toast({
          title: contractProvisionsStore.t(
            'routes.truePay.contractDetails.contractId.provisions.messages.updateSuccess'
          ),
          description: contractProvisionsStore.t(
            'routes.truePay.contractDetails.contractId.provisions.messages.updateDescription'
          ),
          variant: 'success'
        })
      } else {
        await contractProvisionsStore.createProvision()
      }

      await contractProvisionsStore.refreshGrid()

      // Mark as saved to bypass unsaved changes prompt
      contractProvisionsStore.markDrawerAsSaved()

      // Navigate away (drawer will close via route sync, form cleanup in unmount)
      redirectToContractProvisions(contractProvisionsStore)
    } catch (err) {
      contractProvisionsStore.logger.error('Failed to save provision:', err)

      if (isEditMode) {
        contractProvisionsStore.ui.toast({
          title: contractProvisionsStore.t(
            'routes.truePay.contractDetails.contractId.provisions.messages.updateError'
          ),
          description: contractProvisionsStore.t(
            'routes.truePay.contractDetails.contractId.provisions.messages.updateErrorDescription'
          ),
          variant: 'destructive'
        })
      }
    }
  })
}

/**
 * Handler for closing the drawer
 * Prompts for unsaved changes before closing
 */
export const handleClose = action(
  async (
    contractProvisionsStore: ContractProvisionsStore,
    onClose: () => void
  ): Promise<void> => {
    const shouldProceed = await promptForUnsavedChanges(contractProvisionsStore)

    if (!shouldProceed) return

    // Reset form to clear unsaved changes flag before navigation
    contractProvisionsStore.resetDrawerForm()

    onClose()
  }
)

/**
 * Handler for canceling the form
 * Prompts for unsaved changes before resetting
 */
export function handleCancel(contractProvisionsStore: ContractProvisionsStore) {
  return action(async () => {
    const shouldProceed = await promptForUnsavedChanges(
      contractProvisionsStore,
      true
    )

    if (!shouldProceed) return

    // Mark as saved to prevent browser navigation prompt
    contractProvisionsStore.markDrawerAsSaved()

    redirectToContractProvisions(contractProvisionsStore)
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
