import { createLazyFileRoute, useLocation } from '@tanstack/react-router'
import { StandardChargeDrawerLayout } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout'
import type { StandardChargeTab } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout.constants'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId'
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
  let mode: 'view' | 'edit' | 'duplicate' = 'view'
  if (location.pathname.includes('/edit')) {
    mode = 'edit'
  } else if (location.pathname.includes('/duplicate')) {
    mode = 'duplicate'
  }

  return <StandardChargeDrawerLayout mode={mode} tab={tab} />
}
