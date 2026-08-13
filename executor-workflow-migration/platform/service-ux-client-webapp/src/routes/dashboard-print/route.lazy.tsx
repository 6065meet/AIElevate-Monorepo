import { createLazyFileRoute } from '@tanstack/react-router'
import DashboardPrintRoute from '../../components/routes/DashboardPrintRoute/DashboardPrintRoute'

export const Route = createLazyFileRoute('/dashboard-print')({
  component: DashboardPrintRoute
})
