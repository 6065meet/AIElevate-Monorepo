import { createLazyFileRoute, useLocation } from '@tanstack/react-router'
import { StandardChargeDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout'
import type { StandardChargeTab } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout.constants'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_DETAILS
)({
  component: StandardChargeRouteLayout
})

function StandardChargeRouteLayout() {
  const location = useLocation()

  // Determine the active tab based on current pathname
  const tab: StandardChargeTab = location.pathname.includes('/top-claims')
    ? 'top-claims'
    : 'summary'

  // Determine mode based on pathname
  const mode = location.pathname.includes('/edit') ? 'edit' : 'view'

  return <StandardChargeDrawerLayout mode={mode} tab={tab} />
}
