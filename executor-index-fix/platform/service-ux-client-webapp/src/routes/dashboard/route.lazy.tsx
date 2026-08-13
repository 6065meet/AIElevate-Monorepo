import { createLazyFileRoute } from '@tanstack/react-router'
import DashboardRoute from '../../components/routes/DashboardRoute/DashboardRoute'

export const Route = createLazyFileRoute('/dashboard')({
  component: DashboardRoute
})
