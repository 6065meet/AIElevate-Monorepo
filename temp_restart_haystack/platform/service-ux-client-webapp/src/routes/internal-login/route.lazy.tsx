import { createLazyFileRoute } from '@tanstack/react-router'
import InternalLoginRoute from '@/src/components/routes/InternalLoginRoute/InternalLoginRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.INTERNAL_LOGIN)({
  component: InternalLoginRoute
})
