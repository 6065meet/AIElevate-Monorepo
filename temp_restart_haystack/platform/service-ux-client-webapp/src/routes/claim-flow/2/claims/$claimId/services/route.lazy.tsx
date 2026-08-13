import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowClaimDetailsRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CLAIM_FLOW_V2_CLAIM_SERVICES)({
  component: () => <ClaimFlowClaimDetailsRoute tab="services" />
})
