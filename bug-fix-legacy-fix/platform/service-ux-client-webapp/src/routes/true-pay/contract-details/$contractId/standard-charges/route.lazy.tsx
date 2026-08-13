import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import Drawer from '@/src/components/common/Drawer'
import { ContractStandardChargesRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute'
import { useDrawerRouteSync } from '@/src/hooks/useDrawerRouteSync'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'

const StandardChargesPage = observer(function StandardChargesPage() {
  const { contractId } = Route.useParams()
  const { contractsStore } = useStores()

  const contractChargesStore = contractsStore.getChargesStore(contractId)

  // Sync drawer state with route
  useDrawerRouteSync(
    contractChargesStore.drawerStore,
    ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES,
    { contractId }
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
    </>
  )
})

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES
)({
  component: StandardChargesPage
})
