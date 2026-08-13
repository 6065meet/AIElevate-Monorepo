import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowClaimRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CLAIM_FLOW_V2_CLAIM)({
  component: ClaimFlowClaimRoute
})
