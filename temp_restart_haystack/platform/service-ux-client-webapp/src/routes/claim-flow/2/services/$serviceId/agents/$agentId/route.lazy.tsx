import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowServiceAgentRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceAgentRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT)({
  component: ClaimFlowServiceAgentRoute
})
