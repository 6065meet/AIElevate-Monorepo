import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { GeneralModifierDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/GeneralModifierDrawer'
import { ROUTES } from '@/src/routes/config/routeConstants'

const GeneralModifierDrawer = observer(function GeneralModifierDrawer() {
  const { contractId } = Route.useParams()

  return <GeneralModifierDrawerLayout contractId={contractId} />
})

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_MODIFIERS_NEW
)({
  component: GeneralModifierDrawer
})
