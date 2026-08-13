import { createLazyFileRoute } from '@tanstack/react-router'
import OnboardingRoute from '@/src/components/routes/OnboardingRoute/OnboardingRoute'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.ONBOARDING)({
  component: OnboardingRoute
})
