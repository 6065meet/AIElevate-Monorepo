import { createFileRoute } from '@tanstack/react-router'
import { claimFlowServicesV2SearchSchema } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServicesTab.schemas'

export const Route = createFileRoute('/claim-flow/2/services/')({
  validateSearch: claimFlowServicesV2SearchSchema
})
