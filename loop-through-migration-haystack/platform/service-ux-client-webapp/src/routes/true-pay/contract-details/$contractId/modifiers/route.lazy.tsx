import { createLazyFileRoute } from '@tanstack/react-router'
import { ContractModifiersRoute } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractModifiersRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'
export const Route = createLazyFileRoute(ROUTES.TRUE_PAY_CONTRACT_MODIFIERS)({
  component: () => {
    const { contractId } = Route.useParams()
    return <ContractModifiersRoute contractId={contractId} />
  }
})
