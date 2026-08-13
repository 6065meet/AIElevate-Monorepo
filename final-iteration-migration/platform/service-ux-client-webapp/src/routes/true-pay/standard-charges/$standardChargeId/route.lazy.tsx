import { createLazyFileRoute, Outlet } from '@tanstack/react-router'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_DETAILS
)({
  component: () => <Outlet />
})
