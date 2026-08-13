import { action } from 'mobx'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleSelectedFilesChange = (
  contractsCreateStore: ContractsCreateStore
) =>
  action((files: File[]) => {
    contractsCreateStore.setSelectedFiles(files)
  })

export const handleDownloadTemplate = (
  contractsCreateStore: ContractsCreateStore
) =>
  action(async () => {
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
  })
