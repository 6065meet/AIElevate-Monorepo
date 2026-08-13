import { action } from 'mobx'
import type { Toast } from '@/src/hooks/useToast'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleCancelUpload = action(
  (contractsCreateStore: ContractsCreateStore) => () => {
    contractsCreateStore.cancelUpload()
  }
)

export const handleRetryUpload = action(
  (contractsCreateStore: ContractsCreateStore) => () => {
    contractsCreateStore.retryUpload()
  }
)

export const handleGoToContracts = action(
  (
    contractsCreateStore: ContractsCreateStore,
    toast: (options: Toast) => void
  ) =>
    () => {
      const contractId = contractsCreateStore.uploadedContractId

      if (!contractId) {
        contractsCreateStore.logger.error(
          'Cannot navigate to contract: no contract ID found',
          {
            contractId
          }
        )
        return
      }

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

      // Navigate back to the contracts details page
      contractsCreateStore.navigate({
        to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
        params: { contractId }
      })
    }
)
