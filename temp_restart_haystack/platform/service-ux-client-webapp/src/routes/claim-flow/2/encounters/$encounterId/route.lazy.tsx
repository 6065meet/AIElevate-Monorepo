import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowEncounterRoute from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CLAIM_FLOW_V2_ENCOUNTER)({
  component: ClaimFlowEncounterRoute
})
