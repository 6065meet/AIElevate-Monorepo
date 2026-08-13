import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { ModifierDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/ModifierDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const ModifierDrawer = observer(function ModifierDrawer() {
  const { contractId } = Route.useParams()

  return <ModifierDrawerLayout contractId={contractId} />
})

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_MODIFIERS_NEW
)({
  component: ModifierDrawer
})
