import { createLazyFileRoute } from '@tanstack/react-router'
import TruePayRoute from '@/src/components/routes/TruePayRoute/TruePayRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.TRUE_PAY)({
  component: TruePayRoute
})
