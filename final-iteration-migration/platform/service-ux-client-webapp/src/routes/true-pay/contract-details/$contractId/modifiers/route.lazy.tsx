import { createLazyFileRoute, useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext, useContext, useEffect, useMemo } from 'react'
import Drawer from '@/src/components/common/Drawer'
import { ContractModifiersRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractModifiersRoute'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { DrawerStore } from '@/src/stores/DrawerStore'

// Create a context to share the drawer store with child routes
export const ContractModifiersDrawerContext =
  createContext<DrawerStore<ContractModifierEntity> | null>(null)

export const useContractModifiersDrawer = () => {
  const context = useContext(ContractModifiersDrawerContext)
  if (!context) {
    throw new Error(
      'useContractModifiersDrawer must be used within ContractModifiersDrawerContext'
    )
  }
  return context
}

const ContractModifiersPage = observer(() => {
  const { contractId } = Route.useParams()
  const matches = useMatches()
  const lastMatch = matches[matches.length - 1]
  const { rootStore } = useStores()

  // Memoize the base path to avoid recalculating on every render
  // Using router.buildLocation ensures type-safety with validated params
  const baseModifiersPath = useMemo(
    () =>
      rootStore.router.buildLocation({
        to: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS,
        params: { contractId }
      }).href,
    [rootStore.router, contractId]
  )

  // Create drawer store instance
  const drawerStore = useMemo(
    () =>
      new DrawerStore<ContractModifierEntity>(rootStore, {
        type: 'drawer',
        defaultWidth: 'xs',
        closeRoute: baseModifiersPath,
        drawerRoute: baseModifiersPath
      }),
    [rootStore, baseModifiersPath]
  )

  // Sync drawer state with route - delegated to DrawerStore
  // This handles both opening and closing based on the current route
  useEffect(() => {
    void drawerStore.syncWithRoute(lastMatch.pathname)
  }, [lastMatch.pathname, drawerStore])

  return (
    <ContractModifiersDrawerContext.Provider value={drawerStore}>
      {/* Always render the table - it stays visible when drawer opens */}
      <ContractModifiersRoute contractId={contractId} />
      {/* Drawer will slide over the table and render child route via Outlet */}
      <Drawer drawerStore={drawerStore} showHeader={false} />
    </ContractModifiersDrawerContext.Provider>
  )
})

export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_CONTRACT_MODIFIERS)({
  component: ContractModifiersPage
})
