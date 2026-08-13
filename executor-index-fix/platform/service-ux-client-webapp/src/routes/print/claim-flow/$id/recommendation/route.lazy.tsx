import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimDetailsRecommendationPrintRoute from '@/src/components/routes/ClaimFlowRoute/ClaimDetailsRecommendationPrintRoute'

export const Route = createLazyFileRoute(
  '/print/claim-flow/$id/recommendation'
)({
  component: ClaimDetailsRecommendationPrintRoute
})
