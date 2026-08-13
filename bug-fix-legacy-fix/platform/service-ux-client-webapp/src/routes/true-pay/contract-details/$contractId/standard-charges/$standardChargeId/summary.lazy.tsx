import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useStandardChargeDetailStore } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout'
import { SummaryTab } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/SummaryTab/SummaryTab'
import { ROUTES } from '@/src/routes/config/routeConstants'

const ViewChargeRoute = observer(function ViewChargeRoute() {
  const detailStore = useStandardChargeDetailStore()
  const charge = detailStore.charge

  if (!charge) return null

  return <SummaryTab charge={charge} />
})

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY
)({
  component: ViewChargeRoute
})
