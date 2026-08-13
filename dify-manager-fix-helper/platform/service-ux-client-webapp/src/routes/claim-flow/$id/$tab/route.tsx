import { createFileRoute } from '@tanstack/react-router'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import { claimFlowSearchSchema } from '@/src/components/routes/ClaimFlowRoute/schemas'
import type { RouteDisplayMetadata } from '@/src/types/routeDisplay'

export const Route = createFileRoute('/claim-flow/$id/$tab')({
  validateSearch: claimFlowSearchSchema,
  staticData: ensureValue<RouteDisplayMetadata>({
    displayType: 'tab'
  })
})
