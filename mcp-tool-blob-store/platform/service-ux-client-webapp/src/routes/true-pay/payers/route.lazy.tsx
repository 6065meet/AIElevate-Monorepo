import { createLazyFileRoute } from '@tanstack/react-router'
import PayersRoute from '@/src/components/routes/TruePayRoute/PayersRoute/PayersRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_PAYERS)({
  component: PayersRoute
})
