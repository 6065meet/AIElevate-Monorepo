import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import type { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'

const TRANS_BASE = 'routes.truePay.deleteModifier' as const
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
      to: '/true-pay/contract-details/$contractId/modifiers/$modifierId/edit',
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
      to: '/true-pay/contract-details/$contractId/modifiers/new',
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
      to: '/true-pay/contract-details/$contractId/modifiers/$modifierId/edit',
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
export const handleModifierDeletion = (store: ContractModifiersStore) =>
  action((rowData: ContractModifierEntity) => {
    const { deleteConfirmationStore } = store.stores

    deleteConfirmationStore.open({
      itemName: store.t(`${TRANS_BASE}.itemName`),
      suppressConfirmationInput: true,
      onConfirm: async () => {
        await store.deleteModifier(rowData.id)
      },
      onSuccess: () => {
        //close the drawer if it's open (success toast is handled by deleteConfirmationStore)
        if (store.drawerStore.isOpen) {
          store.drawerStore.close()
        }
      },
      errorTitle: store.t(`${TRANS_BASE}.failure.title`),
      errorMessage: store.t(`${TRANS_BASE}.failure.description`),
      successTitle: store.t(`${TRANS_BASE}.successTitle`),
      successDescription: store.t(`${TRANS_BASE}.successDescription`)
    })
  })
