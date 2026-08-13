import { createLazyFileRoute } from '@tanstack/react-router'
import { CreateContractRoute } from '@/src/components/routes/TruePayRoute/ContractsRoute/CreateContractRoute'

export const Route = createLazyFileRoute('/true-pay/contracts/create')({
  component: CreateContractRoute
})
