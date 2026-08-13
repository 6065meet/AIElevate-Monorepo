import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { GeneralProvisionDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/GeneralProvisionDrawer'
import { ROUTES } from '@/src/routes/config/routeConstants'

const GeneralProvisionDrawer = observer(function GeneralProvisionDrawer() {
  const { contractId } = Route.useParams()

  return <GeneralProvisionDrawerLayout contractId={contractId} />
})

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_PROVISIONS_NEW
)({
  component: GeneralProvisionDrawer
})
