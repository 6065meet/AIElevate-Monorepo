import { createLazyFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/routes/config/routeConstants'
import DashboardRoute from '../../components/routes/DashboardRoute/DashboardRoute'

export const Route = createLazyFileRoute(ROUTES.DASHBOARD)({
  component: DashboardRoute
})
