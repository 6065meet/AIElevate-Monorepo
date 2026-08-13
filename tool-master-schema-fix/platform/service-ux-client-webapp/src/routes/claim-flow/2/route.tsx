import { createFileRoute } from '@tanstack/react-router'
import { createClaimFlowVersionAccessGuard } from '@/src/routes/claim-flow/-guards'

export const Route = createFileRoute('/claim-flow/2')({
  beforeLoad: createClaimFlowVersionAccessGuard(2)
})
