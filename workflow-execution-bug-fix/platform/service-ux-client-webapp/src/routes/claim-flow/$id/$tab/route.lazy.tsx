import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimFlowRoute from '@/src/components/routes/ClaimFlowRoute/ClaimFlowRoute'

export const Route = createLazyFileRoute('/claim-flow/$id/$tab')({
  component: ClaimFlowRoute
})
