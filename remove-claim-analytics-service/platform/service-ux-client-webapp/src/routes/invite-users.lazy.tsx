import { createLazyFileRoute } from '@tanstack/react-router'
import InviteUsersRoute from '@/src/components/routes/InviteUsersRoute/InviteUsersRoute'

export const Route = createLazyFileRoute('/invite-users')({
  component: InviteUsersRoute
})
