import { createLazyFileRoute } from '@tanstack/react-router'
import ClaimDetailsRecommendationPrintRoute from '@/src/components/routes/ClaimFlowRoute/ClaimDetailsRecommendationPrintRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'
export const Route = createLazyFileRoute(ROUTES.PRINT_CLAIM_RECOMMENDATION)({
  component: ClaimDetailsRecommendationPrintRoute
})
