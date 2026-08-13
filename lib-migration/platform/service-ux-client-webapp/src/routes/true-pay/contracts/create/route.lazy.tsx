import { createLazyFileRoute } from '@tanstack/react-router'
import CreateRoute from '@/src/components/routes/TruePayRoute/ContractsRoute/CreateRoute/CreateRoute'

export const Route = createLazyFileRoute('/true-pay/contracts/create')({
  component: CreateRoute
})
