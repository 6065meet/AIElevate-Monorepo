import { createLazyFileRoute } from '@tanstack/react-router'
import ConfigRoute from '@/src/components/routes/ConfigRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.CONFIG)({
  component: ConfigRoute
})
