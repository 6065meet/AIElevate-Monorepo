import { action } from 'mobx'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleCancelUpload = (
  contractsCreateStore: ContractsCreateStore
) =>
  action(() => {
    contractsCreateStore.cancelUpload()
  })

export const handleRetryUpload = (contractsCreateStore: ContractsCreateStore) =>
  action(() => {
    contractsCreateStore.retryUpload()
  })

export const handleGoToContracts = (
  contractsCreateStore: ContractsCreateStore
) =>
  action(() => {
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
    contractsCreateStore.ui.toast({
      title: contractsCreateStore.t(
        'routes.truePay.createContract.uploadingModal.successToast.title'
      ),
      description: contractsCreateStore.t(
        'routes.truePay.createContract.uploadingModal.successToast.description'
      ),
      variant: 'success'
    })

    // Navigate back to the contracts details page
    contractsCreateStore.ui.navigate({
      to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
      params: { contractId }
    })
  })
