import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext } from 'react'
import Drawer from '@/src/components/common/Drawer'
import { ContractProvisionsRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import type { DrawerStore } from '@/src/stores/DrawerStore'

// Create a context to share the drawer store with child routes
export const ContractProvisionsDrawerContext =
  createContext<DrawerStore<ContractProvisionEntity> | null>(null)

const EDIT_CONTRACT_ROUTE_ID =
  '/true-pay/contract-details/$contractId/provisions/edit'

const ContractProvisionsPage = observer(function ContractProvisionsPage() {
  const { contractId } = Route.useParams()
  const { contractsStore } = useStores()
  const contractProvisionsStore = contractsStore.getProvisionsStore(contractId)

  // Provision drawer excludes the contract-edit child so it doesn't fight the
  // shared editDrawer for the same base path.
  useDrawerRouteSync(
    contractProvisionsStore.drawerStore,
    '/true-pay/contract-details/$contractId/provisions',
    { contractId },
    {
      excludeRoutes: [EDIT_CONTRACT_ROUTE_ID],
      getBaseSearchSnapshot: () =>
        contractProvisionsStore.getCurrentUrlSearchSnapshot()
    }
  )

  useDrawerRouteSync(
    contractsStore.editDrawer.drawerStore,
    '/true-pay/contract-details/$contractId/provisions',
    { contractId },
    {
      includeRoutes: [EDIT_CONTRACT_ROUTE_ID],
      warnOnMissingCloseRoute: false
    }
  )

  return (
    <ContractProvisionsDrawerContext.Provider
      value={contractProvisionsStore.drawerStore}
    >
      {/* Always render the table - it stays visible when drawer opens */}
      <ContractProvisionsRoute contractId={contractId} />

      {/* Drawer will slide over the table and render child route via Outlet */}
      <Drawer
        drawerStore={contractProvisionsStore.drawerStore}
        showHeader={false}
      />
      <Drawer
        drawerStore={contractsStore.editDrawer.drawerStore}
        showHeader={false}
      />
    </ContractProvisionsDrawerContext.Provider>
  )
})

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/provisions'
)({
  component: ContractProvisionsPage
})
