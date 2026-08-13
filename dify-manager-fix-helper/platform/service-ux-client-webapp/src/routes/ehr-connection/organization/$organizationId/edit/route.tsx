import { createFileRoute } from '@tanstack/react-router'
import { ensureValue } from '@/service-design-system/lib/ensureValue'
import type { RouteDisplayMetadata } from '@/src/types/routeDisplay'

export const Route = createFileRoute(
  '/ehr-connection/organization/$organizationId/edit'
)({
  staticData: ensureValue<RouteDisplayMetadata>({
    displayType: 'modal'
  })
})
