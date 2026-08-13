import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractStandardChargesRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES
)({
  component: () => {
    const { contractId } = Route.useParams()
    return <ContractStandardChargesRoute contractId={contractId} />
  }
})
