import { createLazyFileRoute } from '@tanstack/react-router'
import ServiceListRoute from '@/src/components/routes/TruePayRoute/ServiceListRoute/ServiceListRoute'

export const Route = createLazyFileRoute('/true-pay/service-list')({
  component: ServiceListRoute
})
