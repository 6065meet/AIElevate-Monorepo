import { createLazyFileRoute } from '@tanstack/react-router'
import HealthStatusRoute from '@/src/components/routes/HealthStatusRoute'

export const Route = createLazyFileRoute('/health-status')({
  component: HealthStatusRoute
})
