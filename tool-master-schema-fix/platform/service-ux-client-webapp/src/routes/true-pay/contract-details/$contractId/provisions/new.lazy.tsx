import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { ProvisionDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/ProvisionDrawer'

const ProvisionDrawer = observer(function ProvisionDrawer() {
  const { contractId } = Route.useParams()

  return <ProvisionDrawerLayout contractId={contractId} />
})

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/provisions/new'
)({
  component: ProvisionDrawer
})
