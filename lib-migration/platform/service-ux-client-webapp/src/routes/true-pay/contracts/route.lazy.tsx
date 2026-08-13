import { createLazyFileRoute } from '@tanstack/react-router'
import ContractsRoute from '@/src/components/routes/TruePayRoute/ContractsRoute/ContractsRoute'

export const Route = createLazyFileRoute('/true-pay/contracts')({
  component: ContractsRoute
})
