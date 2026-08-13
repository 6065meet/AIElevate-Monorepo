import { action } from 'mobx'
import type { Toast } from '@/src/hooks/useToast'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleDownloadContractTemplate = action(
  (
    contractsCreateStore: ContractsCreateStore,
    toast: (options: Toast) => void
  ) =>
    async () => {
      const success = await contractsCreateStore.downloadContractTemplate()

      if (success) {
        toast({
          title: contractsCreateStore.t(
            'routes.truePay.createContract.downloadContractTemplate.downloadSuccess.title'
          ),
          description: contractsCreateStore.t(
            'routes.truePay.createContract.downloadContractTemplate.downloadSuccess.description'
          ),
          variant: 'success'
        })
      } else {
        toast({
          title: contractsCreateStore.t(
            'routes.truePay.createContract.downloadContractTemplate.downloadFailure.title'
          ),
          description: contractsCreateStore.t(
            'routes.truePay.createContract.downloadContractTemplate.downloadFailure.description'
          ),
          variant: 'destructive'
        })
      }
    }
)
