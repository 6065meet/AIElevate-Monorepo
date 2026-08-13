import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowServiceAgentDrawerRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceAgentDrawerRoute'

export const Route = createLazyFileRoute(
  '/claim-flow/2/services/$serviceId/agents/$agentId/logs'
)({
  component: () => <ClaimFlowServiceAgentDrawerRoute tab="logs" />
})
