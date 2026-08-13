import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { ModifierDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/ModifierDrawer'

const ModifierDrawer = observer(function ModifierDrawer() {
  const { contractId } = Route.useParams()

  return <ModifierDrawerLayout contractId={contractId} />
})

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/modifiers/new'
)({
  component: ModifierDrawer
})
