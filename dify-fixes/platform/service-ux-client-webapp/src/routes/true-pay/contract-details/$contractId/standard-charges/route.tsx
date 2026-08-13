import { createFileRoute } from '@tanstack/react-router'
import { contractStandardChargesSearchSchema } from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractStandardChargesRoute/schemas'

export const Route = createFileRoute(
  '/true-pay/contract-details/$contractId/standard-charges'
)({
  validateSearch: contractStandardChargesSearchSchema
})
