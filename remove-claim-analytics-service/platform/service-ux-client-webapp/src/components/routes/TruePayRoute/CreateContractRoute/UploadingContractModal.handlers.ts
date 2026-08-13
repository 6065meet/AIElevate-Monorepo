import { action } from 'mobx'
import type { Toast } from '@/src/hooks/useToast'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleCancelUpload = action(
  (contractsCreateStore: ContractsCreateStore) => () => {
    contractsCreateStore.cancelUpload()
  }
)

export const handleGoToContracts = action(
  (
    contractsCreateStore: ContractsCreateStore,
    toast: (options: Toast) => void
  ) =>
    () => {
      const fileId = contractsCreateStore.uploadedFileId

      if (!fileId) {
        contractsCreateStore.logger.error(
          'Cannot navigate to contracts: no file ID found'
        )
        return
      }

      contractsCreateStore.logger.info('Upload completed successfully', {
        fileId
      })

      // Reset form and clear upload state to close the modal
      contractsCreateStore.resetForm()
      contractsCreateStore.clearUploadState()

      // Show success toast
      toast({
        title: contractsCreateStore.t(
          'routes.truePay.createContract.uploadingModal.successToast.title'
        ),
        description: contractsCreateStore.t(
          'routes.truePay.createContract.uploadingModal.successToast.description'
        ),
        variant: 'success'
      })

      // Navigate to contracts list page
      // NOTE: We cannot redirect to a specific contract detail page because contract IDs
      // are generated asynchronously by the AI workflow and are not yet available
      contractsCreateStore.navigate({
        to: ROUTES.TRUE_PAY_CONTRACTS
      })
    }
)
