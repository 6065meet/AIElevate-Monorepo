import { createFileRoute } from '@tanstack/react-router'
import { ensureValue } from '@/service-design-system/lib/ensureValue'
import { claimFlowSearchSchema } from '@/src/components/routes/ClaimFlowRoute/schemas'
import type { RouteDisplayMetadata } from '@/src/types/routeDisplay'

export const Route = createFileRoute('/claim-flow/$id')({
  validateSearch: claimFlowSearchSchema,
  staticData: ensureValue<RouteDisplayMetadata>({
    displayType: 'modal',
    parentRoute: '/claim-flow/'
  })
})
