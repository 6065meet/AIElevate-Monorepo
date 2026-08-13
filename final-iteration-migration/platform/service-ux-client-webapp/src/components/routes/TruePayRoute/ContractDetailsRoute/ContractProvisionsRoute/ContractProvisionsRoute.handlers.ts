import { action } from 'mobx'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import type { Toast } from '@/src/hooks/useToast'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'

/**
 * Handler for editing a contract provision
 * Opens the drawer in edit mode
 * Prevents opening if drawer is currently closing to avoid race conditions
 */
export const handleEdit = action(
  (
    store: ContractProvisionsStore,
    drawerStore: DrawerStore<ContractProvisionEntity>
  ) =>
    (rowData: ContractProvisionEntity) => {
      // Prevent opening drawer while it's closing to avoid race condition
      if (drawerStore.isClosing) {
        store.logger.debug(
          'Prevented edit action during drawer closing animation'
        )
        return
      }

      // Set the provision data in the drawer store
      drawerStore.setData(rowData)

      // Navigate to the edit drawer route
      store.ui.navigate({
        to: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_EDIT,
        params: {
          contractId: store.contractId,
          provisionId: rowData.id
        }
      })
    }
)

/**
 * Handler for deleting a contract provision
 * Opens the delete confirmation modal
 */
export const handleDelete = (
  store: ContractProvisionsStore,
  toast?: (options: Toast) => void,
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
        toast?.({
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
