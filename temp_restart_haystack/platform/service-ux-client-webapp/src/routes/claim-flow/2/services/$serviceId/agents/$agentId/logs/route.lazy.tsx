import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowServiceAgentDrawerRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceAgentDrawerRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(
  ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT_LOGS
)({
  component: () => <ClaimFlowServiceAgentDrawerRoute tab="logs" />
})
