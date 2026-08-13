import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { ProvisionDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/ProvisionDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const ProvisionDrawer = observer(function ProvisionDrawer() {
  const { contractId } = Route.useParams()

  return <ProvisionDrawerLayout contractId={contractId} />
})

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_NEW
)({
  component: ProvisionDrawer
})
