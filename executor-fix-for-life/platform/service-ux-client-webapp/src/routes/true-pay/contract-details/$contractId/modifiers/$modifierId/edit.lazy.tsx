import { createLazyFileRoute } from '@tanstack/react-router'
import { ModifierDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/ModifierDrawer'
import { ROUTES } from '@/src/config/routeConstants'

const ModifierDrawerEdit = () => {
  const { contractId, modifierId } = Route.useParams()

  return (
    <ModifierDrawerLayout contractId={contractId} modifierId={modifierId} />
  )
}

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_MODIFIERS_EDIT
)({
  component: ModifierDrawerEdit
})
