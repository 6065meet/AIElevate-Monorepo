import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowClaimRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimRoute'

export const Route = createLazyFileRoute('/claim-flow/2/claims/$claimId')({
  component: ClaimFlowClaimRoute
})
