import { action } from 'mobx'
import type { Toast } from '@/src/hooks/useToast'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'

export const CREATE_CONTRACT_ROUTE_CLIENT_ID = 'create-contract-route'
export const handleCancelCreateContract = action(
  (contractsCreateStore: ContractsCreateStore) => () => {
    contractsCreateStore.reset()

    contractsCreateStore.navigate({
      to: '/true-pay/contracts'
    })
  }
)

export const handleLeaveCreateContractRoute = action(
  (contractsCreateStore: ContractsCreateStore) => () => {
    contractsCreateStore.discardUnsavedChanges()
  }
)

export const handleSaveDraftContract = action(
  (
    contractsCreateStore: ContractsCreateStore,
    toast: (props: Toast) => void,
    t: UseTypedI18n['t']
  ) =>
    () => {
      function focusOnFirstInvalidControlInFormAfterDelay() {
        setTimeout(() => {
          focusOnFirstInvalidControl(`#${CREATE_CONTRACT_ROUTE_CLIENT_ID}`)
        }, 100)
      }
      // Validate all required fields for draft
      const isValid = contractsCreateStore.validate()

      if (!isValid) {
        // Validation errors are set in the store and will be displayed
        focusOnFirstInvalidControlInFormAfterDelay()
        return
      }

      // Save and get whether files were uploaded
      contractsCreateStore
        .saveDraft()
        .then(hadFilesToUpload => {
          // If no files were uploaded, show success toast and navigate to contract list
          // If files were uploaded, the modal will be shown and navigation happens after
          if (!hadFilesToUpload) {
            toast({
              title: t('routes.truePay.createContract.toast.draftSaved.title'),
              description: t(
                'routes.truePay.createContract.toast.draftSaved.description'
              ),
              variant: 'success'
            })
            contractsCreateStore.navigate({
              to: '/true-pay/contracts'
            })
          }
        })
        .catch(error => {
          console.error('Error saving draft contract:', error)
          const isUpdateMode = contractsCreateStore.isUpdateMode
          const contractId = contractsCreateStore.contractId
          toast({
            title: t('routes.truePay.createContract.toast.saveError.title'),
            description:
              isUpdateMode && contractId
                ? t(
                    'routes.truePay.createContract.toast.saveError.descriptionWithId',
                    { contractId }
                  )
                : t(
                    'routes.truePay.createContract.toast.saveError.descriptionWithoutId'
                  ),
            variant: 'destructive'
          })
        })
    }
)
