import { action } from 'mobx'
import type { ContractDetailsStore } from '@/src/stores/ContractDetailsStore'
import type { ValidRoutePath } from '@/src/types/router'

export const CONTRACT_DETAILS_ROUTE_CLIENT_ID = 'contract-details-route'

export const handleTabChange = (
  contractDetailsStore: ContractDetailsStore,
  contractId: string
) =>
  action((key: React.Key) => {
    contractDetailsStore.ui.navigate({
      to: key as ValidRoutePath,
      params: { contractId }
    })
  })
