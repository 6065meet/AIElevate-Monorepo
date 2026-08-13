import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractProvisionsRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'
export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_CONTRACT_PROVISIONS)({
  component: () => {
    const { contractId } = Route.useParams()
    return <ContractProvisionsRoute contractId={contractId} />
  }
})
