import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractsRouteRouter } from '@/src/components/routes/TruePayRoute/ContractsRoute/ContractsRouteRouter'

export const Route = createLazyFileRoute('/true-pay/contracts')({
  component: ContractsRouteRouter
})
