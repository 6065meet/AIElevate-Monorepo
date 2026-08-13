import { createFileRoute } from '@tanstack/react-router'
import { claimFlowSearchSchema } from '@/src/components/routes/ClaimFlowRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createFileRoute(ROUTES.CLAIM_FLOW_V1_DETAIL)({
  validateSearch: claimFlowSearchSchema
})
