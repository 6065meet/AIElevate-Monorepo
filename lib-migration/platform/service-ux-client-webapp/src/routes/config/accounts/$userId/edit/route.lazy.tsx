import { createLazyFileRoute } from '@tanstack/react-router'
import AccountsRoute from '@/src/components/routes/ConfigRoute/AccountsRoute/AccountsRoute'

export const Route = createLazyFileRoute('/config/accounts/$userId/edit')({
  component: AccountsRoute
})
