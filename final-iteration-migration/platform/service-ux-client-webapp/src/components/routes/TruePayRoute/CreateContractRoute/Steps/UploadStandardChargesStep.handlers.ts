import { action } from 'mobx'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleSelectedFilesChange = action(
  (contractsCreateStore: ContractsCreateStore) => (files: File[]) => {
    contractsCreateStore.setSelectedFiles(files)
  }
)

export const handleDownloadTemplate = action(
  (contractsCreateStore: ContractsCreateStore) => async () => {
    const success = await contractsCreateStore.downloadContractTemplate()
    if (!success) {
      contractsCreateStore.ui.toast({
        title: contractsCreateStore.t(
          'routes.truePay.createContract.downloadTemplateErrorTitle'
        ),
        description: contractsCreateStore.t(
          'routes.truePay.createContract.downloadTemplateErrorDescription'
        ),
        variant: 'destructive'
      })
      return
    }
  }
)
