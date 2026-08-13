import { createFileRoute, redirect } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createFileRoute(ROUTES.CLAIM_FLOW_V2_INDEX)({
  beforeLoad: () => {
    throw redirect({ to: ROUTES.CLAIM_FLOW_V2_CLAIMS_BASE, replace: true })
  }
})
