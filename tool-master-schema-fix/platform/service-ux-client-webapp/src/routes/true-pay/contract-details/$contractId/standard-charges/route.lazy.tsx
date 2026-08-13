import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import Drawer from '@/src/components/common/Drawer'
import { ContractStandardChargesRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'

const EDIT_CONTRACT_ROUTE_ID =
  '/true-pay/contract-details/$contractId/standard-charges/edit'

const StandardChargesPage = observer(function StandardChargesPage() {
  const { contractId } = Route.useParams()
  const { contractsStore } = useStores()

  const contractChargesStore = contractsStore.getChargesStore(contractId)

  // Charge-detail drawer excludes the contract-edit child so it doesn't fight
  // the shared editDrawer for the same base path.
  useDrawerRouteSync(
    contractChargesStore.drawerStore,
    '/true-pay/contract-details/$contractId/standard-charges',
    { contractId },
    {
      excludeRoutes: [EDIT_CONTRACT_ROUTE_ID],
      getBaseSearchSnapshot: () =>
        contractChargesStore.getCurrentUrlSearchSnapshot()
    }
  )

  useDrawerRouteSync(
    contractsStore.editDrawer.drawerStore,
    '/true-pay/contract-details/$contractId/standard-charges',
    { contractId },
    {
      includeRoutes: [EDIT_CONTRACT_ROUTE_ID],
      warnOnMissingCloseRoute: false
    }
  )

  return (
    <>
      {/* Always render the table - it stays visible when drawer opens */}
      <ContractStandardChargesRoute
        contractId={contractId}
        drawerStore={contractChargesStore.drawerStore}
      />
      {/* Drawer will slide over the table and render child route via Outlet */}
      <Drawer
        drawerStore={contractChargesStore.drawerStore}
        showHeader={false}
      />
      <Drawer
        drawerStore={contractsStore.editDrawer.drawerStore}
        showHeader={false}
      />
    </>
  )
})

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges'
)({
  component: StandardChargesPage
})
