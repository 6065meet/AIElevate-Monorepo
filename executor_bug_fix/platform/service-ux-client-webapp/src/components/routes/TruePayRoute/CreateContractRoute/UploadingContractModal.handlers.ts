import { action } from 'mobx'
import type { Toast } from '@/src/hooks/useToast'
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
      const contractIds = contractsCreateStore.uploadedContractIds

      if (contractIds.length === 0) {
        contractsCreateStore.logger.error(
          'Cannot navigate to contracts: no contract IDs found'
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

      // Navigate to contracts list page
      contractsCreateStore.navigate({
        to: '/true-pay/contracts'
      })
    }
)
