import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractDetailsRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_CONTRACT_DETAILS)({
  component: () => {
    const { contractId } = Route.useParams()
    return <ContractDetailsRoute contractId={contractId} />
  }
})
