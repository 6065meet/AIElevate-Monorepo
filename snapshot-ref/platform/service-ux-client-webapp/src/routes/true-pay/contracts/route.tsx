import { createFileRoute } from '@tanstack/react-router'
import { contractsSearchSchema } from '@/src/components/routes/TruePayRoute/ContractsRoute/schemas'
import { ROUTES } from '../../../config/routeConstants'

export const Route = createFileRoute(ROUTES.TRUE_PAY_CONTRACTS)({
  validateSearch: contractsSearchSchema
})
