import { action } from 'mobx'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const CREATE_CONTRACT_ROUTE_CLIENT_ID = 'create-contract-route'

export function shouldEnableCreateContractUnsavedChangesPrompt(
  contractIdFromRoute?: string
): boolean {
  return !contractIdFromRoute
}

export function shouldSuppressCreateContractUnsavedChangesPrompt(
  isUploading: boolean,
  isUploadComplete: boolean,
  hasUploadError: boolean
): boolean {
  return isUploading && !isUploadComplete && !hasUploadError
}

export const handleCancelCreateContract = (
  contractsCreateStore: ContractsCreateStore
) =>
  action(() => {
    if (!contractsCreateStore.hasUnsavedChanges) {
      contractsCreateStore.reset()
    }

    contractsCreateStore.ui.navigate({
      to: '/true-pay/contracts'
    })
  })

export const handleLeaveCreateContractRoute = (
  contractsCreateStore: ContractsCreateStore
) =>
  action(() => {
    contractsCreateStore.discardUnsavedChanges()
  })

export const handleUploadContract = (
  contractsCreateStore: ContractsCreateStore
) =>
  action(() => {
    // Validate form before uploading
    const validationErrors = contractsCreateStore.validate()
    if (validationErrors.length > 0) {
      contractsCreateStore.logger.warn('Cannot upload: validation failed')

      // Focus first invalid field
      contractsCreateStore.focusFirstInvalidField()

      // Show toast error only if the sole error is file upload
      if (
        validationErrors.length === 1 &&
        validationErrors[0].field === 'fileUpload'
      ) {
        contractsCreateStore.ui.toast({
          title: contractsCreateStore.t('common.error'),
          description: contractsCreateStore.t(
            'routes.truePay.createContract.fileUploadValidationError'
          ),
          variant: 'destructive'
        })
      }
      return
    }

    // Upload the contract
    // The modal will show progress and error states for the file-upload
    // phase; a Phase 1 (contract save) failure never opens the modal, so it's
    // toasted here instead - see ContractsCreateStore.contractSaveError.
    contractsCreateStore
      .uploadContract()
      .then(contractId => {
        if (contractId) {
          contractsCreateStore.logger.info(
            'Contract created and uploaded successfully:',
            { contractId }
          )
          return
        }

        if (contractsCreateStore.contractSaveError) {
          contractsCreateStore.ui.toast({
            title: contractsCreateStore.t('common.error'),
            description: contractsCreateStore.contractSaveError,
            variant: 'destructive'
          })
          contractsCreateStore.focusFirstInvalidField()
        }
      })
      .catch(error => {
        // Intentionally do not rethrow - errors are handled by uploadContract()
        // and exposed via the store; the modal displays them to the user.
        contractsCreateStore.logger.error(
          'Upload contract failed in handleUploadContract catch',
          { error }
        )
      })
  })
