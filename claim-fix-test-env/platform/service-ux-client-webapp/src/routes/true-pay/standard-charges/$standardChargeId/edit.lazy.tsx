import { createLazyFileRoute } from '@tanstack/react-router'
import { StandardChargeDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout'

export const Route = createLazyFileRoute(
  '/true-pay/standard-charges/$standardChargeId/edit'
)({
  component: EditChargeRoute
})

function EditChargeRoute() {
  return <StandardChargeDrawerLayout mode="edit" tab="summary" />
}
