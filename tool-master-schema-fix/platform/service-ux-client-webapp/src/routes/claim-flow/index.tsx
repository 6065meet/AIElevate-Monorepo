import { createFileRoute } from '@tanstack/react-router'
import { createClaimFlowIndexGuard } from './-guards'

export const Route = createFileRoute('/claim-flow/')({
  beforeLoad: createClaimFlowIndexGuard()
})
