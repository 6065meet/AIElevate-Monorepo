import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractsRouteRouter } from '@/src/components/routes/TruePayRoute/ContractsRoute/ContractsRouteRouter'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_CONTRACTS)({
  component: ContractsRouteRouter
})
