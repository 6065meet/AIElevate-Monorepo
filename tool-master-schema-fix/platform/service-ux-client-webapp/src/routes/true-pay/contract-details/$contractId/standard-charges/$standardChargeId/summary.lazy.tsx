import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useStandardChargeDetailStore } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/StandardChargeDrawerLayout'
import { SummaryTab } from '@/src/components/routes/TruePayRoute/shared/StandardChargeDrawer/SummaryTab/SummaryTab'

const ViewChargeRoute = observer(function ViewChargeRoute() {
  const detailStore = useStandardChargeDetailStore()
  const charge = detailStore.charge

  if (!charge) return null

  return <SummaryTab charge={charge} />
})

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges/$standardChargeId/summary'
)({
  component: ViewChargeRoute
})
