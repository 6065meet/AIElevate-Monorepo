import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowEncounterRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterRoute'

export const Route = createLazyFileRoute(
  '/claim-flow/2/encounters/$encounterId'
)({
  component: ClaimFlowEncounterRoute
})
