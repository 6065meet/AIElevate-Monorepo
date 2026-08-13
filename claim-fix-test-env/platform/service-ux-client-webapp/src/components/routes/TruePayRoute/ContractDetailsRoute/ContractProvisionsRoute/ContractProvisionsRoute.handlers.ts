import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { ROUTES } from '@/src/routes/config/routeConstants'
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
      to: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_EDIT,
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
      to: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_NEW,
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
      to: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_EDIT,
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
export const handleProvisionDeletion = (
  store: ContractProvisionsStore,
  onDeleteSuccess?: () => void
) =>
  action((rowData: ContractProvisionEntity) => {
    const { deleteConfirmationStore } = store.stores

    deleteConfirmationStore.open({
      itemName: store.t('routes.truePay.deleteProvision.itemName'),
      suppressConfirmationInput: true,
      onConfirm: async () => {
        try {
          await store.deleteProvision(rowData.id)
        } catch (error) {
          // Set error message in the modal
          deleteConfirmationStore.setError(
            `${store.t('routes.truePay.deleteProvision.failure.title')}: ${store.t('routes.truePay.deleteProvision.failure.description')}`
          )
          throw error
        }
      },
      onSuccess: () => {
        store.ui.toast({
          title:
            deleteConfirmationStore.config?.successTitle ||
            store.t('routes.truePay.deleteProvision.successTitle'),
          description:
            deleteConfirmationStore.config?.successDescription ||
            store.t('routes.truePay.deleteProvision.successDescription'),
          variant: 'success'
        })
        // Call the optional success callback (e.g., to close drawer)
        onDeleteSuccess?.()
      }
    })
  })
