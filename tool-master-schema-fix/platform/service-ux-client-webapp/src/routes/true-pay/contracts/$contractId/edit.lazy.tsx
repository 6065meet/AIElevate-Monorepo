import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractEditDrawer } from '@/src/components/routes/TruePayRoute/shared/ContractEditDrawer'

export const Route = createLazyFileRoute(
  '/true-pay/contracts/$contractId/edit'
)({
  component: ContractEditDrawer
})
