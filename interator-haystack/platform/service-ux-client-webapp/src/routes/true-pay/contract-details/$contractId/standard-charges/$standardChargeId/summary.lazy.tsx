import { createLazyFileRoute } from '@tanstack/react-router'
import { StandardChargeDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY
)({
  component: StandardChargeDrawerLayout
})
