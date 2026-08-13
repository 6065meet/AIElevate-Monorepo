import { createFileRoute } from '@tanstack/react-router'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import type { RouteDisplayMetadata } from '@/src/types/routeDisplay'

export const Route = createFileRoute(
  '/true-pay/contract-details/$contractId/contract-provisions'
)({
  staticData: ensureValue<RouteDisplayMetadata>({
    displayType: 'tab'
  })
})
