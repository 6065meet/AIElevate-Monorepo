import { action } from 'mobx'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ContractsStore } from '@/src/stores/ContractsStore'

export const CONTRACTS_ROUTE_CLIENT_ID = 'contracts-route'

export const handleCreateContract = action(
  (contractsStore: ContractsStore) => () => {
    contractsStore.navigate({ to: ROUTES.TRUE_PAY_CREATE_CONTRACT })
  }
)

export const handleRowClick = action(
  (contractsStore: ContractsStore) => (event: { data?: { id?: string } }) => {
    const contractId = event.data?.id
    if (contractId) {
      contractsStore.navigate({
        to: '/true-pay/contract-details/$contractId',
        params: { contractId }
      })
    }
  }
)
