import { createLazyFileRoute } from '@tanstack/react-router'
import LoginRoute from '@/src/components/routes/LoginRoute/LoginRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.LOGIN)({
  component: LoginRoute
})
