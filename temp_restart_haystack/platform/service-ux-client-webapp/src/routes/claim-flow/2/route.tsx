import { createFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import { mapClaimFlowV2ToFallback } from '@/src/routes/claim-flow/-urlMapper'
import { claimFlowVersionConfig } from '@/src/routes/claim-flow/-versionConfig'
import { createVersionAccessGuard } from '@/src/utils/routeVersionGuard'

export const Route = createFileRoute(ROUTES.CLAIM_FLOW_V2_BASE)({
  beforeLoad: createVersionAccessGuard(
    'release-ux-ai-8166-show-claimflowv-2',
    claimFlowVersionConfig,
    mapClaimFlowV2ToFallback
  )
})
