import { createFileRoute } from '@tanstack/react-router'
import { claimFlowClaimsV2SearchSchema } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimsTab.schemas'

export const Route = createFileRoute('/claim-flow/2/claims/')({
  validateSearch: claimFlowClaimsV2SearchSchema
})
