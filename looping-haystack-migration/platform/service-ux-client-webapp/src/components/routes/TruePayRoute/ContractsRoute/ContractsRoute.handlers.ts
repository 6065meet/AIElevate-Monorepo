import { action } from 'mobx'
import type { ContractEntity } from '@/src/entities/ContractEntity'
import type { Toast } from '@/src/hooks/useToast'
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
 * Opens the delete confirmation modal and handles deletion
 */
export const handleDelete = (
  contractsStore: ContractsStore,
  toast?: (options: Toast) => void
) =>
  action((rowData: ContractEntity) => {
    const { deleteConfirmationStore } = contractsStore.stores

    deleteConfirmationStore.open({
      itemName: contractsStore.t('routes.truePay.deleteContract.itemName'),
      onConfirm: async () => {
        try {
          await contractsStore.environment.contractsRestService.deleteContract(
            rowData.id
          )

          // Refresh the contracts grid
          await contractsStore.refreshContracts()
        } catch (error) {
          // Set error message in the modal
          deleteConfirmationStore.setError(
            `${contractsStore.t('routes.truePay.deleteContract.failure.title')}: ${contractsStore.t('routes.truePay.deleteContract.failure.description')}`
          )
          throw error
        }
      },
      onSuccess: () => {
        toast?.({
          title: deleteConfirmationStore.config?.successTitle || '',
          description: deleteConfirmationStore.config?.successDescription,
          variant: 'success'
        })
      }
    })
  })
