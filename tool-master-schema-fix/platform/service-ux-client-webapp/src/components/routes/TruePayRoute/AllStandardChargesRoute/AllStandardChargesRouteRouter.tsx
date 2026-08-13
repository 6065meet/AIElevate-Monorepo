import { observer } from 'mobx-react-lite'
import Drawer from '@/src/components/common/Drawer'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import { AllStandardChargesRoute } from '.'

export const AllStandardChargesRouteRouter = observer(() => {
  const { allStandardChargesStore } = useStores()

  // Sync drawer state with route
  useDrawerRouteSync(
    allStandardChargesStore.drawerStore,
    '/true-pay/standard-charges',
    undefined,
    {
      getBaseSearchSnapshot: () =>
        allStandardChargesStore.getCurrentUrlSearchSnapshot()
    }
  )

  return (
    <>
      <AllStandardChargesRoute
        drawerStore={allStandardChargesStore.drawerStore}
      />
      <Drawer
        drawerStore={allStandardChargesStore.drawerStore}
        showHeader={false}
      />
    </>
  )
})
