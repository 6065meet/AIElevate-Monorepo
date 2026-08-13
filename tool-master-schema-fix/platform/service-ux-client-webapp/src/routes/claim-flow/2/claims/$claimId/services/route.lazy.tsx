import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowClaimDetailsRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsRoute'

export const Route = createLazyFileRoute(
  '/claim-flow/2/claims/$claimId/services'
)({
  component: () => <ClaimFlowClaimDetailsRoute tab="services" />
})
