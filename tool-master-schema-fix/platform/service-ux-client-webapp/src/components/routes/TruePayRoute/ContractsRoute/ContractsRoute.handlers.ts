import { action } from 'mobx'
import type { ContractEntity } from '@/src/entities/ContractEntity'
import type { ContractsStore } from '@/src/stores/ContractsStore'

const TRANS_BASE_DEACTIVATE = 'routes.truePay.deactivateContract' as const
const TRANS_BASE_DELETE = 'routes.truePay.deleteContract' as const
export const CONTRACTS_ROUTE_CLIENT_ID = 'contracts-route'

export const handleCreateContract = (contractsStore: ContractsStore) =>
  action(() => {
    contractsStore.ui.navigate({ to: '/true-pay/create-contract' })
  })

export const handleRowClick = (contractsStore: ContractsStore) =>
  action((event: { data?: { id?: string } }) => {
    const contractId = event.data?.id
    if (contractId) {
      contractsStore.ui.navigate({
        to: '/true-pay/contract-details/$contractId',
        params: { contractId }
      })
    }
  })

/**
 * Handler for editing a contract's own fields (name, payer, organizations,
 * effective/end dates). Navigates to the edit route; that route's beforeLoad
 * populates the form and sets the drawer's close route.
 */
export const handleEditContract = (contractsStore: ContractsStore) =>
  action((contract: ContractEntity) => {
    contractsStore.ui.navigate({
      to: '/true-pay/contracts/$contractId/edit',
      params: { contractId: contract.id }
    })
  })

/**
 * Handler for viewing related claims for a contract
 */
export const handleViewRelatedClaims = (_contractsStore: ContractsStore) =>
  action((rowData: ContractEntity) => {
    // TODO: Implement view related claims functionality
    console.log('View Related Claims for:', rowData.contractName)
  })

/**
 * Handler for deactivating a contract
 * Opens the deactivation confirmation modal and handles deactivation
 */
export const handleDeactivate = (contractsStore: ContractsStore) =>
  action(async (rowData: ContractEntity) => {
    const { deleteConfirmationStore } = contractsStore.stores
    const contractNameTokens = { contractName: rowData.contractName }
    deleteConfirmationStore.open({
      itemName: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.itemName`),
      recordName: contractsStore.t(
        `${TRANS_BASE_DEACTIVATE}.itemNameAndContractName`,
        contractNameTokens
      ),
      title: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.title`),
      warningMessage: contractsStore.ui.tReact(
        `${TRANS_BASE_DEACTIVATE}.description`,
        contractNameTokens
      ),
      confirmLabel: contractsStore.ui.tReact(
        `${TRANS_BASE_DEACTIVATE}.confirmLabel`
      ),
      confirmText: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.confirmText`),
      confirmButtonLabel: contractsStore.t(
        `${TRANS_BASE_DEACTIVATE}.confirmButton`
      ),
      cancelButtonLabel: contractsStore.t(
        `${TRANS_BASE_DEACTIVATE}.cancelButton`
      ),
      placeholder: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.placeholder`),
      successTitle: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.success.title`),
      successDescription: contractsStore.t(
        `${TRANS_BASE_DEACTIVATE}.success.description`,
        contractNameTokens
      ),
      errorTitle: contractsStore.t(`${TRANS_BASE_DEACTIVATE}.failure.title`),
      errorMessage: contractsStore.t(
        `${TRANS_BASE_DEACTIVATE}.failure.description`
      ),
      confirmButtonProps: {
        iconBefore: contractsStore.ui.createStandardIcon('deactivate')
      },
      onConfirm: async () => {
        await contractsStore.environment.contractsRestService.deactivateContract(
          rowData.id
        )

        // Refresh the contracts grid
        await contractsStore.refreshContracts()
      }
    })
  })

/**
 * Handler for deleting a contract
 * Opens the delete confirmation modal and handles deletion
 */
export const handleDelete = (contractsStore: ContractsStore) =>
  action(async (rowData: ContractEntity) => {
    const { deleteConfirmationStore } = contractsStore.stores

    deleteConfirmationStore.open({
      itemName: contractsStore.t(`${TRANS_BASE_DELETE}.itemName`),
      recordName: contractsStore.t(
        `${TRANS_BASE_DELETE}.itemNameAndRecordName`,
        {
          recordName: rowData.contractName
        }
      ),
      onConfirm: async () => {
        await contractsStore.environment.contractsRestService.deleteContract(
          rowData.id
        )
        // Refresh the contracts grid
        await contractsStore.refreshContracts()
      },
      errorTitle: contractsStore.t(`${TRANS_BASE_DELETE}.failure.title`),
      errorMessage: contractsStore.ui.tReact(
        `${TRANS_BASE_DELETE}.failure.description`,
        {
          recordName: rowData.contractName
        }
      )
    })
  })
