import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractProvisionsRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/contract-provisions'
)({
  component: () => {
    const { contractId } = Route.useParams()
    return <ContractProvisionsRoute contractId={contractId} />
  }
})
