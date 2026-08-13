import { createFileRoute } from '@tanstack/react-router'
import { claimFlowSearchSchema } from '@/src/components/routes/ClaimFlowRoute/schemas'

export const Route = createFileRoute('/claim-flow/$id/$tab')({
  validateSearch: claimFlowSearchSchema,
  staticData: {
    displayType: 'tab'
  }
})
