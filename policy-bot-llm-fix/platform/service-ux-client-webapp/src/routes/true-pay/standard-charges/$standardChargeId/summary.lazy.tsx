import { createLazyFileRoute } from '@tanstack/react-router'
import { StandardChargeDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout'

export const Route = createLazyFileRoute(
  '/true-pay/standard-charges/$standardChargeId/summary'
)({
  component: StandardChargeDrawerLayout
})
