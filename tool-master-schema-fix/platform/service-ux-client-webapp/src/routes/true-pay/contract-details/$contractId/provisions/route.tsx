import { createFileRoute } from '@tanstack/react-router'
import { contractProvisionsSearchSchema } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute/schemas'

export const Route = createFileRoute(
  '/true-pay/contract-details/$contractId/provisions'
)({
  validateSearch: contractProvisionsSearchSchema
})
