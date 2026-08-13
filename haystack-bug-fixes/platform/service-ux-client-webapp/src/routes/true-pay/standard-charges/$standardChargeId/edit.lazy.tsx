import { createLazyFileRoute } from '@tanstack/react-router'
import { StandardChargeDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_EDIT
)({
  component: EditChargeRoute
})

function EditChargeRoute() {
  return <StandardChargeDrawerLayout mode="edit" tab="summary" />
}
