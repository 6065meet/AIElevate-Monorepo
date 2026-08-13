import { action } from 'mobx'
import type { Toast } from '@/src/hooks/useToast'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleCancelUpload = action(
  (contractsCreateStore: ContractsCreateStore) => () => {
    contractsCreateStore.cancelUpload()
  }
)

export const handleGoToContract = action(
  (
    contractsCreateStore: ContractsCreateStore,
    toast: (options: Toast) => void
  ) =>
    () => {
      const contractId = contractsCreateStore.uploadedContractId

      if (!contractId) {
        contractsCreateStore.logger.error(
          'Cannot navigate to contract: contract ID not found'
        )
        return
      }

      // Clear upload state to close the modal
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

      // Navigate to contract detail page
      contractsCreateStore.navigate({
        to: '/true-pay/contract-details/$contractId',
        params: { contractId }
      })
    }
)
