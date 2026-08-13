import { createFileRoute } from '@tanstack/react-router'
import { allStandardChargesSearchSchema } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/schemas'

export const Route = createFileRoute('/true-pay/standard-charges')({
  validateSearch: allStandardChargesSearchSchema
})
