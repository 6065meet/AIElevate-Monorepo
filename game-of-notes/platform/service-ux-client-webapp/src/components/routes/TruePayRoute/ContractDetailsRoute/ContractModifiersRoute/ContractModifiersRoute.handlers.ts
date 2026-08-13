import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'

/**
 * Handles row click events on the modifiers grid
 * Navigates to the modifier edit drawer
 */
export const handleRowClick = (store: ContractModifiersStore) =>
  action((event: RowClickedEvent<ContractModifierEntity>) => {
    const modifier = event.data
    if (!modifier) return

    // Navigate to the edit drawer route
    // The drawer will fetch its own data independently
    store.ui.navigate({
      to: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS_EDIT,
      params: {
        contractId: store.contractId,
        modifierId: modifier.id
      }
    })
  })

/**
 * Handler for creating a new contract modifier
 * Navigates to the new modifier drawer
 */
export const handleCreate = (store: ContractModifiersStore) =>
  action(() => {
    store.ui.navigate({
      to: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS_NEW,
      params: {
        contractId: store.contractId
      }
    })
  })

/**
 * Handler for editing a contract modifier
 * Opens the drawer in edit mode
 */
export const handleModifierEdition = (store: ContractModifiersStore) =>
  action((rowData: ContractModifierEntity) => {
    // Navigate to the edit drawer route
    // The drawer will fetch its own data independently
    store.ui.navigate({
      to: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS_EDIT,
      params: {
        contractId: store.contractId,
        modifierId: rowData.id
      }
    })
  })

/**
 * Handler for deleting a contract modifier
 * Opens the delete confirmation modal
 */
export const handleModifierDeletion = (
  store: ContractModifiersStore,
  onDeleteSuccess?: () => void
) =>
  action((rowData: ContractModifierEntity) => {
    const { deleteConfirmationStore } = store.stores

    deleteConfirmationStore.open({
      itemName: store.t('routes.truePay.deleteModifier.itemName'),
      suppressConfirmationInput: true,
      onConfirm: async () => {
        try {
          await store.deleteModifier(rowData.id)
        } catch (error) {
          // Set error message in the modal
          deleteConfirmationStore.setError(
            `${store.t('routes.truePay.deleteModifier.failure.title')}: ${store.t('routes.truePay.deleteModifier.failure.description')}`
          )
          throw error
        }
      },
      onSuccess: () => {
        store.ui.toast({
          title:
            deleteConfirmationStore.config?.successTitle ||
            store.t('routes.truePay.deleteModifier.successTitle'),
          description:
            deleteConfirmationStore.config?.successDescription ||
            store.t('routes.truePay.deleteModifier.successDescription'),
          variant: 'success'
        })
        // Call the optional success callback (e.g., to close drawer)
        onDeleteSuccess?.()
      }
    })
  })
