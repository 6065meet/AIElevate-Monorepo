import { createLazyFileRoute } from '@tanstack/react-router'
import { AllStandardChargesRouteRouter } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/AllStandardChargesRouteRouter'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_STANDARD_CHARGES)({
  component: AllStandardChargesRouteRouter
})
