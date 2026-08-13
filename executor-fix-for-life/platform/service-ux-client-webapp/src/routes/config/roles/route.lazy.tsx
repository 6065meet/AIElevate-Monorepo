import { createLazyFileRoute } from '@tanstack/react-router'
import RolesRoute from '@/src/components/routes/ConfigRoute/RolesRoute/RolesRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.ROLES)({
  component: RolesRoute
})
