import { createFileRoute } from '@tanstack/react-router'
import { contractStandardChargesSearchSchema } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createFileRoute(ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES)(
  {
    validateSearch: contractStandardChargesSearchSchema
  }
)
