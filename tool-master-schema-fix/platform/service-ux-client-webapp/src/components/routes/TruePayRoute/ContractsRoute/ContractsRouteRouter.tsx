import { observer } from 'mobx-react-lite'
import Drawer from '@/src/components/common/Drawer'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import { ContractsRoute } from './ContractsRoute'

export const ContractsRouteRouter = observer(() => {
  const { contractsStore } = useStores()

  useDrawerRouteSync(
    contractsStore.editDrawer.drawerStore,
    '/true-pay/contracts',
    undefined,
    { warnOnMissingCloseRoute: false }
  )

  return (
    <>
      <ContractsRoute />
      <Drawer
        drawerStore={contractsStore.editDrawer.drawerStore}
        showHeader={false}
      />
    </>
  )
})
