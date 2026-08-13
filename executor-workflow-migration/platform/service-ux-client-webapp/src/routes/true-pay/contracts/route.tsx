import { createFileRoute } from '@tanstack/react-router'
import { contractsSearchSchema } from '@/src/components/routes/TruePayRoute/ContractsRoute/schemas'

export const Route = createFileRoute('/true-pay/contracts')({
  validateSearch: contractsSearchSchema,
  staticData: {
    displayType: 'tab'
  }
})
