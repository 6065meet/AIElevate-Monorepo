import { createLazyFileRoute } from '@tanstack/react-router'
import { TopClaimsTab } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/TopClaimsTab/TopClaimsTab'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_STANDARD_CHARGE_TOP_CLAIMS
)({
  component: TopClaimsRoute
})

function TopClaimsRoute() {
  return <TopClaimsTab />
}
