import { createFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createFileRoute(ROUTES.EHR_CONNECTION_CREATE)({
  // No search params or validation needed for create flow
})
