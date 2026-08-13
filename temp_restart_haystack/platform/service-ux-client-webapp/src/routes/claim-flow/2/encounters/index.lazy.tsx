import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowRouteV2 from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowRouteV2'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CLAIM_FLOW_V2_ENCOUNTERS_INDEX)(
  {
    component: ClaimFlowRouteV2
  }
)
