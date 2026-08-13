import { createLazyFileRoute } from '@tanstack/react-router'
import HealthStatusRoute from '@/src/components/routes/HealthStatusRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.HEALTH_STATUS)({
  component: HealthStatusRoute
})
