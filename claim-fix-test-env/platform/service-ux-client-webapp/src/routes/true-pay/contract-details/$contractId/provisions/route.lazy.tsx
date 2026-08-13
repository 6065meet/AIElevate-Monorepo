import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext } from 'react'
import Drawer from '@/src/components/common/Drawer'
import { ContractProvisionsRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { DrawerStore } from '@/src/stores/DrawerStore'

// Create a context to share the drawer store with child routes
export const ContractProvisionsDrawerContext =
  createContext<DrawerStore<ContractProvisionEntity> | null>(null)

const ContractProvisionsPage = observer(function ContractProvisionsPage() {
  const { contractId } = Route.useParams()
  const { contractsStore } = useStores()
  const contractProvisionsStore = contractsStore.getProvisionsStore(contractId)

  // Sync drawer state with route
  useDrawerRouteSync(
    contractProvisionsStore.drawerStore,
    ROUTES.TRUE_PAY_CONTRACT_PROVISIONS,
    { contractId }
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
    </ContractProvisionsDrawerContext.Provider>
  )
})

export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_CONTRACT_PROVISIONS)({
  component: ContractProvisionsPage
})
