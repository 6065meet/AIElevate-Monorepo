import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowServiceAgentDrawerRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceAgentDrawerRoute'

export const Route = createLazyFileRoute(
  '/claim-flow/2/services/$serviceId/agents/$agentId/details'
)({
  component: () => <ClaimFlowServiceAgentDrawerRoute tab="details" />
})
