import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowServiceRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CLAIM_FLOW_V2_SERVICE)({
  component: ClaimFlowServiceRoute
})
