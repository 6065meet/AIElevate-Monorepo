import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractDetailsRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId'
)({
  component: () => {
    const { contractId } = Route.useParams()
    return <ContractDetailsRoute contractId={contractId} />
  }
})
