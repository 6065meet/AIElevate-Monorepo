import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext } from 'react'
import Drawer from '@/src/components/common/Drawer'
import { ContractModifiersRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractModifiersRoute'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { DrawerStore } from '@/src/stores/DrawerStore'

// Create a context to share the drawer store with child routes
export const ContractModifiersDrawerContext =
  createContext<DrawerStore<ContractModifierEntity> | null>(null)

const ContractModifiersPage = observer(function ContractModifiersPage() {
  const { contractId } = Route.useParams()
  const { contractsStore } = useStores()

  const contractModifiersStore = contractsStore.getModifiersStore(contractId)

  // Sync drawer state with route
  useDrawerRouteSync(
    contractModifiersStore.drawerStore,
    ROUTES.TRUE_PAY_CONTRACT_MODIFIERS,
    { contractId }
  )

  return (
    <ContractModifiersDrawerContext.Provider
      value={contractModifiersStore.drawerStore}
    >
      {/* Always render the table - it stays visible when drawer opens */}
      <ContractModifiersRoute contractId={contractId} />
      {/* Drawer will slide over the table and render child route via Outlet */}
      <Drawer
        drawerStore={contractModifiersStore.drawerStore}
        showHeader={false}
      />
    </ContractModifiersDrawerContext.Provider>
  )
})

export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_CONTRACT_MODIFIERS)({
  component: ContractModifiersPage
})
