import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractEditDrawer } from '@/src/components/routes/TruePayRoute/shared/ContractEditDrawer'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges/edit'
)({
  component: ContractEditDrawer
})
