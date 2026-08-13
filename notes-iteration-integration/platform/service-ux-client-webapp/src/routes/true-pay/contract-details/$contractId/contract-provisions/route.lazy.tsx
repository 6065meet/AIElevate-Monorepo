import { createLazyFileRoute, useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext, useContext, useEffect, useMemo } from 'react'
import Drawer from '@/src/components/common/Drawer'
import { ContractProvisionsRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { DrawerStore } from '@/src/stores/DrawerStore'

// Create a context to share the drawer store with child routes
export const ContractProvisionsDrawerContext =
  createContext<DrawerStore<ContractProvisionEntity> | null>(null)

export const useContractProvisionsDrawer = () => {
  const context = useContext(ContractProvisionsDrawerContext)
  if (!context) {
    throw new Error(
      'useContractProvisionsDrawer must be used within ContractProvisionsDrawerContext'
    )
  }
  return context
}

const ContractProvisionsPage = observer(function ContractProvisionsPage() {
  const { contractId } = Route.useParams()
  const { rootStore } = useStores()
  const matches = useMatches()
  const lastMatch = matches[matches.length - 1]

  // Memoize the base path to avoid recalculating on every render
  const baseProvisionsPath = useMemo(
    () =>
      ROUTES.TRUE_PAY_CONTRACT_PROVISIONS.replace('$contractId', contractId),
    [contractId]
  )

  // Create a drawer store - memoized to persist across re-renders
  // Using useMemo instead of useState to make the dependency on rootStore explicit
  const drawerStore = useMemo(
    () =>
      new DrawerStore<ContractProvisionEntity>(rootStore, {
        type: 'drawer',
        defaultWidth: 'xs',
        closeRoute: baseProvisionsPath,
        drawerRoute: baseProvisionsPath
      }),
    [rootStore, baseProvisionsPath]
  )

  // Sync drawer state with route - delegated to DrawerStore
  // This handles both opening and closing based on the current route
  useEffect(() => {
    void drawerStore.syncWithRoute(lastMatch.pathname)
  }, [lastMatch.pathname, drawerStore])

  return (
    <ContractProvisionsDrawerContext.Provider value={drawerStore}>
      {/* Always render the table - it stays visible when drawer opens */}
      <ContractProvisionsRoute contractId={contractId} />
      {/* Drawer will slide over the table and render child route via Outlet */}
      <Drawer drawerStore={drawerStore} showHeader={false} />
    </ContractProvisionsDrawerContext.Provider>
  )
})

export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_CONTRACT_PROVISIONS)({
  component: ContractProvisionsPage
})
