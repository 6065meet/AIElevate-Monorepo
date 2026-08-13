import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowRouteV2 from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowRouteV2'

export const Route = createLazyFileRoute('/claim-flow/2/services/')({
  component: ClaimFlowRouteV2
})
