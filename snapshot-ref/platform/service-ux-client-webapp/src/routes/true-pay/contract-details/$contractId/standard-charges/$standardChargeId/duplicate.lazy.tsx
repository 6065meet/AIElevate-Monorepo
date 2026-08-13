import { createLazyFileRoute } from '@tanstack/react-router'
import { StandardChargeDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_DUPLICATE_STANDARD_CHARGE
)({
  component: DuplicateChargeRoute
})

function DuplicateChargeRoute() {
  return <StandardChargeDrawerLayout mode="duplicate" tab="summary" />
}
