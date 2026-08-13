import { action } from 'mobx'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleSelectedFilesChange = action(
  (contractsCreateStore: ContractsCreateStore) => (files: File[]) => {
    contractsCreateStore.setSelectedFiles(files)
  }
)
