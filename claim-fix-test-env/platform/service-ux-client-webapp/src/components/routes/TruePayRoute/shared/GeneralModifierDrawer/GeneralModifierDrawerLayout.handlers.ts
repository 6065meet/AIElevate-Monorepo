import { action } from 'mobx'
import type { Nullish } from '@/library-common-resources/types/helpers'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import { TRANSLATION_KEYS } from './GeneralModifierDrawerLayout.utils'

/**
 * Prompts the user to confirm discarding unsaved changes
 */
async function promptForUnsavedChanges(
  store: ContractModifiersStore,
  useBackLabel = false
): Promise<boolean> {
  if (!store.drawerHasUnsavedChanges) {
    return true
  }

  const confirmed = await store.ui.showConfirm(
    store.t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE),
    {
      title: store.t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE),
      confirmLabel: store.t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD),
      cancelLabel: store.t(
        useBackLabel ? TRANSLATION_KEYS.BACK : TRANSLATION_KEYS.CANCEL
      )
    }
  )

  return confirmed
}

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
          title: contractsStore.t(TRANSLATION_KEYS.LOAD_ERROR_TITLE),
          description: contractsStore.t(
            TRANSLATION_KEYS.LOAD_ERROR_DESCRIPTION
          ),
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
  _isEditMode: boolean,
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

      // Mark as saved to bypass unsaved changes prompt
      store.markDrawerAsSaved()

      // Navigate back to modifiers list
      redirectToContractModifiers(store)
    } catch (err) {
      store.rootStore.logger.error('Failed to save modifier:', err)
    }
  })
}

/**
 * Creates a stateless cancel handler
 */
export function handleCancel(store: ContractModifiersStore) {
  return action(async (): Promise<void> => {
    const shouldProceed = await promptForUnsavedChanges(store, true)

    if (!shouldProceed) {
      return
    }

    // Mark as saved to prevent browser navigation prompt
    store.markDrawerAsSaved()

    redirectToContractModifiers(store)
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
