import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractStandardChargesRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute'

export const Route = createLazyFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges'
)({
  component: () => {
    const { contractId } = Route.useParams()
    return <ContractStandardChargesRoute contractId={contractId} />
  }
})
