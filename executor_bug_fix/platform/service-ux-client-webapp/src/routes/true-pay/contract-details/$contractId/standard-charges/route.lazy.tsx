import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractStandardChargesRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute'

export const STANDARD_CHARGES_ROUTE =
  '/true-pay/contract-details/$contractId/standard-charges'
export const Route = createLazyFileRoute(STANDARD_CHARGES_ROUTE)({
  component: () => {
    const { contractId } = Route.useParams()
    return <ContractStandardChargesRoute contractId={contractId} />
  }
})
