import { createLazyFileRoute } from '@tanstack/react-router'
import { ModifierDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/ModifierDrawer'

const ModifierDrawerEdit = () => {
  const { contractId, modifierId } = Route.useParams()

  return (
    <ModifierDrawerLayout contractId={contractId} modifierId={modifierId} />
  )
}

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/modifiers/$modifierId/edit'
)({
  component: ModifierDrawerEdit
})
