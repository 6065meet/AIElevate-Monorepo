import { createFileRoute } from '@tanstack/react-router'
import { contractProvisionsSearchSchema } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute/schemas'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createFileRoute(ROUTES.TRUE_PAY_CONTRACT_PROVISIONS)({
  validateSearch: contractProvisionsSearchSchema
})
