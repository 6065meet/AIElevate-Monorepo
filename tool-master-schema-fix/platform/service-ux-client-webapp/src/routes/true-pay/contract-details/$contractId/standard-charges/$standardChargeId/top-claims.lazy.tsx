import { createLazyFileRoute } from '@tanstack/react-router'
import { TopClaimsTab } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/TopClaimsTab/TopClaimsTab'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/top-claims'
)({
  component: TopClaimsRoute
})

function TopClaimsRoute() {
  return <TopClaimsTab />
}
