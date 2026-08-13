import { createLazyFileRoute } from '@tanstack/react-router'
import { AllStandardChargesRouteRouter } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/AllStandardChargesRouteRouter'

export const Route = createLazyFileRoute('/true-pay/standard-charges')({
  component: AllStandardChargesRouteRouter
})
