import { createLazyFileRoute } from '@tanstack/react-router'
import InviteUsersRoute from '@/src/components/routes/InviteUsersRoute/InviteUsersRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.INVITE_USERS)({
  component: InviteUsersRoute
})
