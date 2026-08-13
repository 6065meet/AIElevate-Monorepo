import { createFileRoute } from '@tanstack/react-router'
import { createClaimFlowVersionAccessGuard } from '@/src/routes/claim-flow/-guards'

export const Route = createFileRoute('/claim-flow/1')({
  beforeLoad: createClaimFlowVersionAccessGuard(1)
})
