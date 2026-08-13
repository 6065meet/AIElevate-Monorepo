import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowServiceAgentRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceAgentRoute'

export const Route = createLazyFileRoute(
  '/claim-flow/2/services/$serviceId/agents/$agentId'
)({
  component: ClaimFlowServiceAgentRoute
})
