import { createFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import { createVersionedIndexGuard } from '@/src/utils/routeVersionGuard'
import { claimFlowVersionConfig } from './-versionConfig'

export const Route = createFileRoute(ROUTES.CLAIM_FLOW_INDEX)({
  beforeLoad: createVersionedIndexGuard(claimFlowVersionConfig)
})
