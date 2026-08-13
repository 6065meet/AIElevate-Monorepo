import { createLazyFileRoute } from '@tanstack/react-router'
import { StandardChargeDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges/new'
)({
  component: CreateChargeRoute
})

function CreateChargeRoute() {
  return <StandardChargeDrawerLayout mode="create" />
}
