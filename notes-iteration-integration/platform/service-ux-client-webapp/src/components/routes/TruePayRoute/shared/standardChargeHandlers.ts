import { action } from 'mobx'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { Toast } from '@/src/hooks/useToast'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'

/**
 * Shared handler for deleting a standard charge
 * Opens the delete confirmation modal
 *
 * @param store - The store instance (ContractChargesStore or AllStandardChargesStore)
 * @param toast - Optional toast notification function
 * @param onDeleteSuccess - Optional callback to execute after successful deletion (e.g., close drawer)
 */
export const createHandleDelete = (
  store: ContractChargesStore,
  toast?: (options: Toast) => void,
  onDeleteSuccess?: (deletedChargeId: string) => void
) =>
  action((rowData: ContractChargeEntity) => {
    const { deleteConfirmationStore } = store.stores

    deleteConfirmationStore.open({
      itemName: store.t('routes.truePay.deleteStandardCharge.itemName'),
      suppressConfirmationInput: true,
      onConfirm: async () => {
        try {
          await store.environment.contractsRestService.deleteStandardCharge(
            rowData.id
          )

          // Clear cache and trigger grid refresh to show updated data
          store.refreshGrid()
        } catch (error) {
          // Set error message in the modal
          deleteConfirmationStore.setError(
            `${store.t('routes.truePay.deleteStandardCharge.failure.title')}: ${store.t('routes.truePay.deleteStandardCharge.failure.description')}`
          )
          throw error
        }
      },
      onSuccess: () => {
        toast?.({
          title: deleteConfirmationStore.config?.successTitle || '',
          description: deleteConfirmationStore.config?.successDescription,
          variant: 'success'
        })

        // Execute post-delete callback (e.g., close drawer)
        if (onDeleteSuccess) {
          onDeleteSuccess(rowData.id)
        }
      }
    })
  })
