import { createLazyFileRoute } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import DashboardPrintRoute from '../../components/routes/DashboardPrintRoute/DashboardPrintRoute'

export const Route = createLazyFileRoute(ROUTES.DASHBOARD_PRINT)({
  component: DashboardPrintRoute
})
