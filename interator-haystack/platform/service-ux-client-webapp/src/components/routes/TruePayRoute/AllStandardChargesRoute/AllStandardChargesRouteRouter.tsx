import { useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext, useContext, useEffect, useMemo } from 'react'
import { DeleteConfirmationModal } from '@/src/components/common/DeleteConfirmationModal'
import Drawer from '@/src/components/common/Drawer'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { DrawerStore } from '@/src/stores/DrawerStore'
import { AllStandardChargesRoute } from '.'

// Create a context to share the drawer store with child routes
export const AllStandardChargesDrawerContext =
  createContext<DrawerStore<ContractChargeEntity> | null>(null)

export const useAllStandardChargesDrawer = () => {
  const context = useContext(AllStandardChargesDrawerContext)
  if (!context) {
    throw new Error(
      'useAllStandardChargesDrawer must be used within AllStandardChargesDrawerContext'
    )
  }
  return context
}

export const AllStandardChargesRouteRouter = observer(() => {
  const { rootStore } = useStores()
  const matches = useMatches()
  const lastMatch = matches[matches.length - 1]

  // Memoize the base path to avoid recalculating on every render
  const baseStandardChargesPath = useMemo(
    () => ROUTES.TRUE_PAY_STANDARD_CHARGES,
    []
  )

  // Create a drawer store - memoized to persist across re-renders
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
    <AllStandardChargesDrawerContext.Provider value={drawerStore}>
      <AllStandardChargesRoute drawerStore={drawerStore} />
      <Drawer drawerStore={drawerStore} showHeader={false} />
      <DeleteConfirmationModal
        store={rootStore.stores.deleteConfirmationStore}
      />
    </AllStandardChargesDrawerContext.Provider>
  )
})
