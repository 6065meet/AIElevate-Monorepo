import { createLazyFileRoute, useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext, useContext, useEffect, useMemo } from 'react'
import { DeleteConfirmationModal } from '@/src/components/common/DeleteConfirmationModal'
import Drawer from '@/src/components/common/Drawer'
import { ContractStandardChargesRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { DrawerStore } from '@/src/stores/DrawerStore'

// Create a context to share the drawer store with child routes
export const StandardChargesDrawerContext =
  createContext<DrawerStore<ContractChargeEntity> | null>(null)

export const useStandardChargesDrawer = () => {
  const context = useContext(StandardChargesDrawerContext)
  if (!context) {
    throw new Error(
      'useStandardChargesDrawer must be used within StandardChargesDrawerContext'
    )
  }
  return context
}

const StandardChargesPage = observer(function StandardChargesPage() {
  const { contractId } = Route.useParams()
  const { rootStore } = useStores()
  const matches = useMatches()
  const lastMatch = matches[matches.length - 1]

  // Memoize the base path to avoid recalculating on every render
  const baseStandardChargesPath = useMemo(
    () =>
      ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES.replace(
        '$contractId',
        contractId
      ),
    [contractId]
  )

  // Create a drawer store - memoized to persist across re-renders
  // Using useMemo instead of useState to make the dependency on rootStore explicit
  const drawerStore = useMemo(
    () =>
      new DrawerStore<ContractChargeEntity>(rootStore, {
        type: 'drawer',
        defaultWidth: 'xs',
        closeRoute: baseStandardChargesPath,
        drawerRoute: baseStandardChargesPath
      }),
    [rootStore, baseStandardChargesPath]
  )

  // Sync drawer state with route - delegated to DrawerStore
  // This handles both opening and closing based on the current route
  useEffect(() => {
    void drawerStore.syncWithRoute(lastMatch.pathname)
  }, [lastMatch.pathname, drawerStore])

  return (
    <StandardChargesDrawerContext.Provider value={drawerStore}>
      {/* Always render the table - it stays visible when drawer opens */}
      <ContractStandardChargesRoute
        contractId={contractId}
        drawerStore={drawerStore}
      />
      {/* Drawer will slide over the table and render child route via Outlet */}
      <Drawer drawerStore={drawerStore} showHeader={false} />
      <DeleteConfirmationModal
        store={rootStore.stores.deleteConfirmationStore}
      />
    </StandardChargesDrawerContext.Provider>
  )
})

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES
)({
  component: StandardChargesPage
})
