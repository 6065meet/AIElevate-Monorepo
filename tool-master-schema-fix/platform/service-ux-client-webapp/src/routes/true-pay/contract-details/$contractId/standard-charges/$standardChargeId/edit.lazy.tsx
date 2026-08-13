import { createLazyFileRoute } from '@tanstack/react-router'
import { StandardChargeDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/edit'
)({
  component: EditChargeRoute
})

function EditChargeRoute() {
  return <StandardChargeDrawerLayout mode="edit" tab="summary" />
}
