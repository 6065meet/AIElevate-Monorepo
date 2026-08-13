import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowEncounterDetailsRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterDetailsRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CLAIM_FLOW_V2_ENCOUNTER_CLAIMS)(
  {
    component: () => <ClaimFlowEncounterDetailsRoute tab="claims" />
  }
)
