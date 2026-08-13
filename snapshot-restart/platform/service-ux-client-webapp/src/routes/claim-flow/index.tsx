import { createFileRoute } from '@tanstack/react-router'
import { claimFlowSearchSchema } from '@/src/components/routes/ClaimFlowRoute/schemas'
import { ROUTES } from '../../config/routeConstants'

export const Route = createFileRoute(ROUTES.CLAIM_FLOW_INDEX)({
  validateSearch: claimFlowSearchSchema
})
