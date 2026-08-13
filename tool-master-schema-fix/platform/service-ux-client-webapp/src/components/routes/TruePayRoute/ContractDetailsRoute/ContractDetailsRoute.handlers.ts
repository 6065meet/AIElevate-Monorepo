import { action } from 'mobx'
import type { ContractEntity } from '@/src/entities/ContractEntity'
import type { ContractDetailsStore } from '@/src/stores/ContractDetailsStore'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import type { ValidRoutePath } from '@/src/types/router'

export const CONTRACT_DETAILS_ROUTE_CLIENT_ID = 'contract-details-route'

export const handleTabChange = (
  contractDetailsStore: ContractDetailsStore,
  contractId: string
) =>
  action((key: React.Key) => {
    contractDetailsStore.ui.navigate({
      // Safe: the tab keys are declared as the contract-details child route
      // paths, but react-aria erases that to React.Key; navigate() needs the
      // ValidRoutePath union back. A runtime guard would have no valid
      // fallback route to offer.
      to: key as ValidRoutePath,
      params: { contractId }
    })
  })

/**
 * Handler for editing a contract's own fields from the contract details page.
 * Routes to the currently-active tab's /edit child so the tab content stays
 * mounted behind the drawer overlay.
 */
export const handleEditContract = (
  contractsStore: ContractsStore,
  contract: ContractEntity
) =>
  action((): void => {
    const detailsStore = contractsStore.getDetailsStore(contract.id)
    const currentPath =
      contractsStore.environment.router.state.location.pathname
    const activeTab = detailsStore.getActiveTab(currentPath, contract.id)
    switch (activeTab) {
      case '/true-pay/contract-details/$contractId/provisions':
        contractsStore.ui.navigate({
          to: '/true-pay/contract-details/$contractId/provisions/edit',
          params: { contractId: contract.id }
        })
        return
      case '/true-pay/contract-details/$contractId/modifiers':
        contractsStore.ui.navigate({
          to: '/true-pay/contract-details/$contractId/modifiers/edit',
          params: { contractId: contract.id }
        })
        return
      default:
        contractsStore.ui.navigate({
          to: '/true-pay/contract-details/$contractId/standard-charges/edit',
          params: { contractId: contract.id }
        })
    }
  })
