import { action } from 'mobx'
import type { ContractEntity } from '@/src/entities/ContractEntity'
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

/**
 * Handler for viewing related claims for a contract
 */
export const handleViewRelatedClaims = action(
  (_contractsStore: ContractsStore) => (rowData: ContractEntity) => {
    // TODO: Implement view related claims functionality
    console.log('View Related Claims for:', rowData.contractName)
  }
)

/**
 * Handler for deactivating a contract
 */
export const handleDeactivate = action(
  (_contractsStore: ContractsStore) => (rowData: ContractEntity) => {
    // TODO: Implement deactivate functionality
    console.log('Deactivate:', rowData.contractName)
  }
)

/**
 * Handler for deleting a contract
 */
export const handleDelete = action(
  (_contractsStore: ContractsStore) => (rowData: ContractEntity) => {
    // TODO: Implement delete functionality
    console.log('Delete:', rowData.contractName)
  }
)
