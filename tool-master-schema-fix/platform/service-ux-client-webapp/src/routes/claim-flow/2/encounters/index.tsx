import { createFileRoute } from '@tanstack/react-router'
import { claimFlowEncountersV2SearchSchema } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncountersTab.schemas'

export const Route = createFileRoute('/claim-flow/2/encounters/')({
  validateSearch: claimFlowEncountersV2SearchSchema
})
