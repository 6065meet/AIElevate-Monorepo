import { createLazyFileRoute } from '@tanstack/react-router'
import { CreateContractRoute } from '@/src/components/routes/TruePayRoute/ContractsRoute/CreateContractRoute'

export const Route = createLazyFileRoute('/true-pay/create-contract')({
  component: CreateContractRoute
})
