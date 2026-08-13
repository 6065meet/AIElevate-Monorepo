import { createLazyFileRoute } from '@tanstack/react-router'
import AccountsRoute from '@/src/components/routes/ConfigRoute/AccountsRoute/AccountsRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.ACCOUNTS_BULK_EDIT)({
  component: AccountsRoute
})
