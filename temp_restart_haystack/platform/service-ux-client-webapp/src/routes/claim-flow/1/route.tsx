import { createFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import { mapClaimFlowV1ToFallback } from '@/src/routes/claim-flow/-urlMapper'
import { claimFlowVersionConfig } from '@/src/routes/claim-flow/-versionConfig'
import { createVersionAccessGuard } from '@/src/utils/routeVersionGuard'

export const Route = createFileRoute(ROUTES.CLAIM_FLOW_V1_BASE)({
  beforeLoad: createVersionAccessGuard(
    'release-ux-ai-5377-claim-flow',
    claimFlowVersionConfig,
    mapClaimFlowV1ToFallback
  )
})
