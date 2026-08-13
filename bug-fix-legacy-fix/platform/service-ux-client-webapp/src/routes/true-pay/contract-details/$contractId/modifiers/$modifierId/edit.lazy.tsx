import { createLazyFileRoute } from '@tanstack/react-router'
import { GeneralModifierDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/GeneralModifierDrawer'
import { ROUTES } from '@/src/routes/config/routeConstants'

const GeneralModifierDrawerEdit = () => {
  const { contractId, modifierId } = Route.useParams()

  return (
    <GeneralModifierDrawerLayout
      contractId={contractId}
      modifierId={modifierId}
    />
  )
}

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_MODIFIERS_EDIT
)({
  component: GeneralModifierDrawerEdit
})
