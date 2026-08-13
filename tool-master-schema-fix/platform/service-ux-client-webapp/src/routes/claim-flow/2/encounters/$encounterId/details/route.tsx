import { createFileRoute } from '@tanstack/react-router'
import { claimFlowEncounterClaimsSearchSchema } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterClaimsList.schemas'

export const Route = createFileRoute(
  '/claim-flow/2/encounters/$encounterId/details'
)({
  validateSearch: claimFlowEncounterClaimsSearchSchema
})
