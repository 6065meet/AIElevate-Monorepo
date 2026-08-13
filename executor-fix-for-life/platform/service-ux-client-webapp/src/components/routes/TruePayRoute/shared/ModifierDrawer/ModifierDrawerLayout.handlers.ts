import { action } from 'mobx'
import type { Nullish } from '@/library-common-resources/types/helpers'
import { ROUTES } from '@/src/config/routeConstants'
import type { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.modifiers.messages' as const
/**
 * Loads modifier data into the drawer for editing
 */
export function handleModifierDrawerOnLoad(
  contractsStore: ContractsStore,
  contractId: string,
  modifierId: string,
  payerId: Nullish<string>
) {
  return action(async () => {
    const logger = contractsStore.logger

    if (!payerId) {
      logger.warn('Payer ID is missing; cannot load modifier')
      return
    }

    const modifiersStore = contractsStore.getModifiersStore(contractId)
    modifiersStore.drawerStore.setData(null)

    // Initialize the drawer form with payer ID
    modifiersStore.initializeDrawerForm(payerId)

    modifiersStore
      .loadModifierForEdit(modifierId, modifiersStore.drawerStore)
      .catch(error => {
        logger.error('Failed to load modifier for edit:', error)

        contractsStore.ui.toast({
          title: contractsStore.t(`${TRANS_BASE}.loadError`),
          description: contractsStore.t(`${TRANS_BASE}.loadErrorDescription`),
          variant: 'destructive'
        })
      })
  })
}

/**
 * Unloads modifier data from the drawer on unmount
 */
export function handleModifierDrawerOnUnload(
  contractsStore: ContractsStore,
  contractId: string
) {
  return action(() => {
    const modifiersStore = contractsStore.getModifiersStore(contractId)
    modifiersStore.drawerStore.setData(null)
    modifiersStore.resetDrawerForm()
  })
}

/**
 * Creates a stateless save handler
 */
export function handleSave(
  store: ContractModifiersStore,
  isEditMode: boolean,
  formId: string
) {
  return action(async (): Promise<void> => {
    const isValid = store.validateDrawerForm()

    if (!isValid) {
      setTimeout(() => {
        focusOnFirstInvalidControl(`#${formId}`)
      }, 0)
      return
    }

    try {
      await store.saveDrawerModifier()

      // Show success toast
      store.ui.toast({
        title: store.t(
          isEditMode
            ? 'routes.truePay.contractDetails.contractId.modifiers.messages.updateSuccess'
            : 'routes.truePay.contractDetails.contractId.modifiers.messages.createSuccess'
        ),
        description: store.t(
          isEditMode
            ? 'routes.truePay.contractDetails.contractId.modifiers.messages.updateDescription'
            : 'routes.truePay.contractDetails.contractId.modifiers.messages.createDescription'
        ),
        variant: 'success'
      })
    } catch (err) {
      store.rootStore.logger.error('Failed to save modifier:', err)

      // Show error toast
      store.ui.toast({
        title: store.t(
          isEditMode
            ? 'routes.truePay.contractDetails.contractId.modifiers.messages.updateError'
            : 'routes.truePay.contractDetails.contractId.modifiers.messages.createError'
        ),
        description:
          err instanceof Error
            ? err.message
            : store.t(
                isEditMode
                  ? 'routes.truePay.contractDetails.contractId.modifiers.messages.updateErrorDescription'
                  : 'routes.truePay.contractDetails.contractId.modifiers.messages.createErrorDescription'
              ),
        variant: 'destructive'
      })
      return
    }

    // success! Navigate away (drawer will close via route sync, form cleanup in unmount)
    store.drawerStore.close()
  })
}

/**
 * Creates a stateless cancel handler
 * Closes the drawer, letting the UnsavedChangesPrompt blocker handle the prompt
 */
export function handleCancel(store: ContractModifiersStore) {
  return action((): void => {
    store.drawerStore.close()
  })
}

/**
 * Creates a stateless close handler for the X button
 * Closes the drawer, letting the UnsavedChangesPrompt blocker handle the prompt
 */
export function handleClose(store: ContractModifiersStore) {
  return action((): void => {
    store.drawerStore.close()
  })
}

/**
 * Creates a stateless leave handler for unsaved changes prompt
 */
export function handleLeave(store: ContractModifiersStore) {
  return action((): void => {
    store.resetDrawerForm()
  })
}

/**
 * Redirects to the contract modifiers list view.
 */
export function redirectToContractModifiers(store: ContractModifiersStore) {
  const contractId = store.contractId

  store.ui.navigate({
    to: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS,
    params: { contractId }
  })
}
