import { createFileRoute } from '@tanstack/react-router'
import { allStandardChargesSearchSchema } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createFileRoute(ROUTES.TRUE_PAY_STANDARD_CHARGES)({
  validateSearch: allStandardChargesSearchSchema
})
