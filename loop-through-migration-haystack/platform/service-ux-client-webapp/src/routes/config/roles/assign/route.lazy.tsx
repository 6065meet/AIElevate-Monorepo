import { createLazyFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/routes/config/routeConstants'
import RolesRoute from '../../../../components/routes/ConfigRoute/RolesRoute/RolesRoute'

export const Route = createLazyFileRoute(ROUTES.ROLES_ASSIGN)({
  component: RolesRoute
})
