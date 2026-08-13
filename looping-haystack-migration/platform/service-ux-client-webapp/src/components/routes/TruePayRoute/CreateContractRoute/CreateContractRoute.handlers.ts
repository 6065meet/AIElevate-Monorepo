import { action } from 'mobx'
import type { Toast } from '@/src/hooks/useToast'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const CREATE_CONTRACT_ROUTE_CLIENT_ID = 'create-contract-route'

export const handleCancelCreateContract = action(
  (contractsCreateStore: ContractsCreateStore) => () => {
    contractsCreateStore.reset()
    contractsCreateStore.navigate({
      to: ROUTES.TRUE_PAY_CONTRACTS
    })
  }
)

export const handleLeaveCreateContractRoute = action(
  (contractsCreateStore: ContractsCreateStore) => () => {
    contractsCreateStore.discardUnsavedChanges()
  }
)

export const handleUploadContract = action(
  (
    contractsCreateStore: ContractsCreateStore,
    toast: (props: Toast) => void,
    t: UseTypedI18n['t']
  ) =>
    () => {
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
          toast({
            title: t('common.error'),
            description: t(
              'routes.truePay.createContract.fileUploadValidationError'
            ),
            variant: 'destructive'
          })
        }
        return
      }

      // Upload the contract
      // The modal will show progress and error states
      contractsCreateStore
        .uploadContract()
        .then(contractId => {
          if (contractId) {
            contractsCreateStore.logger.info(
              'Contract created and uploaded successfully:',
              { contractId }
            )
          }
          // Don't show toast or navigate here - the modal handles the UX
        })
        .catch(error => {
          // Intentionally do not rethrow - errors are handled by uploadContract()
          // and exposed via the store; the modal displays them to the user.
          contractsCreateStore.logger.error(
            'Upload contract failed in handleUploadContract catch',
            { error }
          )
        })
    }
)
