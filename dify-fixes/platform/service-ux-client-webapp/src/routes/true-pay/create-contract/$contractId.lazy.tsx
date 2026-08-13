import { createLazyFileRoute } from '@tanstack/react-router'
import { CreateContractRoute } from '@/src/components/routes/TruePayRoute/CreateContractRoute'

export const Route = createLazyFileRoute(
  '/true-pay/create-contract/$contractId'
)({
  component: CreateContractRoute
})
