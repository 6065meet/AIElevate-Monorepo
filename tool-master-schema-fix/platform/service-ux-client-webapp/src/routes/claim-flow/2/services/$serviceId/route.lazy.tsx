import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowServiceRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceRoute'

export const Route = createLazyFileRoute('/claim-flow/2/services/$serviceId')({
  component: ClaimFlowServiceRoute
})
