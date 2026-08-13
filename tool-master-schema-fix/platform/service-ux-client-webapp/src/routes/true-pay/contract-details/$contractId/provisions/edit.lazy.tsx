import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractEditDrawer } from '@/src/components/routes/TruePayRoute/shared/ContractEditDrawer'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/provisions/edit'
)({
  component: ContractEditDrawer
})
