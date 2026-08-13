import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext } from 'react'
import Drawer from '@/src/components/common/Drawer'
import { ContractModifiersRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractModifiersRoute'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import type { DrawerStore } from '@/src/stores/DrawerStore'

// Create a context to share the drawer store with child routes
export const ContractModifiersDrawerContext =
  createContext<DrawerStore<ContractModifierEntity> | null>(null)

const EDIT_CONTRACT_ROUTE_ID =
  '/true-pay/contract-details/$contractId/modifiers/edit'

const ContractModifiersPage = observer(function ContractModifiersPage() {
  const { contractId } = Route.useParams()
  const { contractsStore } = useStores()

  const contractModifiersStore = contractsStore.getModifiersStore(contractId)

  // Modifier drawer excludes the contract-edit child so it doesn't fight the
  // shared editDrawer for the same base path.
  useDrawerRouteSync(
    contractModifiersStore.drawerStore,
    '/true-pay/contract-details/$contractId/modifiers',
    { contractId },
    {
      excludeRoutes: [EDIT_CONTRACT_ROUTE_ID],
      getBaseSearchSnapshot: () =>
        contractModifiersStore.getCurrentUrlSearchSnapshot()
    }
  )

  useDrawerRouteSync(
    contractsStore.editDrawer.drawerStore,
    '/true-pay/contract-details/$contractId/modifiers',
    { contractId },
    {
      includeRoutes: [EDIT_CONTRACT_ROUTE_ID],
      warnOnMissingCloseRoute: false
    }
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
      <Drawer
        drawerStore={contractsStore.editDrawer.drawerStore}
        showHeader={false}
      />
    </ContractModifiersDrawerContext.Provider>
  )
})

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/modifiers'
)({
  component: ContractModifiersPage
})
