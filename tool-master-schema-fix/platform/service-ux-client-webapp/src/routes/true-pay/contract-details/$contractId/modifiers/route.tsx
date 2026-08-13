import { createFileRoute } from '@tanstack/react-router'
import { contractModifiersSearchSchema } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractModifiersRoute/schemas'

export const Route = createFileRoute(
  '/true-pay/contract-details/$contractId/modifiers'
)({
  validateSearch: contractModifiersSearchSchema
})
