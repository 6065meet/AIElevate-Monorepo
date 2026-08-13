import { action } from 'mobx'
import type { Toast } from '@/src/hooks/useToast'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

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

export const handleUploadContract = action(
  (
    contractsCreateStore: ContractsCreateStore,
    toast: (props: Toast) => void,
    t: UseTypedI18n['t']
  ) =>
    () => {
      // Upload the contract
      contractsCreateStore
        .uploadContract()
        .then(contractIds => {
          contractsCreateStore.logger.info(
            'Contracts uploaded successfully:',
            contractIds
          )
          toast({
            title: t('routes.truePay.createContract.toast.uploadSuccess.title'),
            description: t(
              'routes.truePay.createContract.toast.uploadSuccess.description'
            ),
            variant: 'success'
          })
          // Navigate to contracts list after successful upload
          contractsCreateStore.navigate({
            to: '/true-pay/contracts'
          })
        })
        .catch(error => {
          contractsCreateStore.logger.error('Error uploading contract:', error)
          toast({
            title: t('routes.truePay.createContract.toast.uploadError.title'),
            description: t(
              'routes.truePay.createContract.toast.uploadError.description'
            ),
            variant: 'destructive'
          })
        })
    }
)

export const handleDownloadTemplate = action(
  (contractsCreateStore: ContractsCreateStore) => () => {
    contractsCreateStore.downloadContractTemplate()
  }
)

export const handleSelectedFilesChange = action(
  (contractsCreateStore: ContractsCreateStore) => (files: File[]) => {
    contractsCreateStore.setSelectedFiles(files)
  }
)
