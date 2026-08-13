import { createLazyFileRoute } from '@tanstack/react-router'
import ReturnRoute from '@/src/components/routes/LoginRoute/ReturnRoute/ReturnRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.LOGIN_RETURN)({
  component: ReturnRoute
})
