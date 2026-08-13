import { action } from 'mobx'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

const TRANS_BASE =
  'routes.truePay.createContract.toast.downloadTemplate' as const
const DOWNLOAD_TEMPLATE_TOAST_KEYS = {
  successTitle: `${TRANS_BASE}.success.title`,
  successDescription: `${TRANS_BASE}.success.description`,
  errorTitle: `${TRANS_BASE}.error.title`,
  errorDescription: `${TRANS_BASE}.error.description`
} as const

export const handleSelectedFilesChange = (
  contractsCreateStore: ContractsCreateStore
) =>
  action((files: File[]) => {
    contractsCreateStore.setSelectedFiles(files)
  })

export const handleDownloadTemplate = (
  contractsCreateStore: ContractsCreateStore
) =>
  action(() => {
    if (contractsCreateStore.isDownloadingCSVTemplate) {
      return
    }

    void contractsCreateStore.downloadContractTemplate().then(
      action(result => {
        if (result.status === 'success') {
          contractsCreateStore.ui.toast({
            title: contractsCreateStore.t(
              DOWNLOAD_TEMPLATE_TOAST_KEYS.successTitle
            ),
            description: contractsCreateStore.t(
              DOWNLOAD_TEMPLATE_TOAST_KEYS.successDescription
            ),
            variant: 'success'
          })
          return
        }

        contractsCreateStore.ui.toast({
          title: contractsCreateStore.t(
            DOWNLOAD_TEMPLATE_TOAST_KEYS.errorTitle
          ),
          description: contractsCreateStore.t(
            DOWNLOAD_TEMPLATE_TOAST_KEYS.errorDescription
          ),
          variant: 'destructive'
        })
      })
    )
  })
