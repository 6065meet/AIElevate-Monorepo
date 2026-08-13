import { createFileRoute } from '@tanstack/react-router'
import { contractModifiersSearchSchema } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractModifiersRoute/schemas'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createFileRoute(ROUTES.TRUE_PAY_CONTRACT_MODIFIERS)({
  validateSearch: contractModifiersSearchSchema
})
