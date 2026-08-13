import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractModifiersRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractModifiersRoute'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/modifiers'
)({
  component: () => {
    const { contractId } = Route.useParams()
    return <ContractModifiersRoute contractId={contractId} />
  }
})
