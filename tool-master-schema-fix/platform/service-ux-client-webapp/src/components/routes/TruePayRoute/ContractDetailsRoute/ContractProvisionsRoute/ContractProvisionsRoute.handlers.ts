import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'

/**
 * Handles row click events on the provisions grid
 * Navigates to the provision edit drawer
 */
export const handleRowClick = (store: ContractProvisionsStore) =>
  action((event: RowClickedEvent<ContractProvisionEntity>) => {
    const provision = event.data
    if (!provision) return

    // Navigate to the edit drawer route
    // The drawer will fetch its own data independently
    store.ui.navigate({
      to: '/true-pay/contract-details/$contractId/provisions/$provisionId/edit',
      params: {
        contractId: store.contractId,
        provisionId: provision.id
      }
    })
  })

/**
 * Handler for creating a new contract provision
 * Navigates to the new provision drawer
 */
export const handleCreate = (store: ContractProvisionsStore) =>
  action(() => {
    store.ui.navigate({
      to: '/true-pay/contract-details/$contractId/provisions/new',
      params: {
        contractId: store.contractId
      }
    })
  })

/**
 * Handler for editing a contract provision
 * Opens the drawer in edit mode
 */
export const handleProvisionEdition = (store: ContractProvisionsStore) =>
  action((rowData: ContractProvisionEntity) => {
    // Navigate to the edit drawer route
    // The drawer will fetch its own data independently
    store.ui.navigate({
      to: '/true-pay/contract-details/$contractId/provisions/$provisionId/edit',
      params: {
        contractId: store.contractId,
        provisionId: rowData.id
      }
    })
  })

/**
 * Handler for deleting a contract provision
 * Opens the delete confirmation modal
 */
export const handleProvisionDeletion = (store: ContractProvisionsStore) =>
  action((rowData: ContractProvisionEntity) => {
    const { deleteConfirmationStore } = store.stores
    const transBaseDelete = 'routes.truePay.deleteProvision' as const
    deleteConfirmationStore.open({
      itemName: store.t(`${transBaseDelete}.itemName`),
      suppressConfirmationInput: true,
      onConfirm: async () => {
        await store.deleteProvision(rowData.id)
      },
      onSuccess: () => {
        // Close the drawer after successful deletion (success toast is handled by deleteConfirmationStore)
        if (store.drawerStore.isOpen) {
          store.drawerStore.close()
        }
      },
      errorTitle: store.t(`${transBaseDelete}.failure.title`),
      errorMessage: store.t(`${transBaseDelete}.failure.description`),
      successTitle: store.t(`${transBaseDelete}.successTitle`),
      successDescription: store.t(`${transBaseDelete}.successDescription`)
    })
  })
