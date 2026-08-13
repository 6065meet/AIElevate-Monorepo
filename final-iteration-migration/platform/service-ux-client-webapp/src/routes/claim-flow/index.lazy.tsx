import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowRoute from '@/src/components/routes/ClaimFlowRoute/ClaimFlowRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CLAIM_FLOW_INDEX)({
  component: ClaimFlowRoute
})
