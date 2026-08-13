import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowEncounterDetailsRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterDetailsRoute'

export const Route = createLazyFileRoute(
  '/claim-flow/2/encounters/$encounterId/details'
)({
  component: ClaimFlowEncounterDetailsRoute
})
