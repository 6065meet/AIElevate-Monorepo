import { createLazyFileRoute } from '@tanstack/react-router'
import AuthRoute from '@/src/components/routes/ConfigRoute/AuthRoute/AuthRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.STATUS)({
  component: AuthRoute
})
