import { createLazyFileRoute } from '@tanstack/react-router'
import OnboardingRoute from '@/src/components/routes/OnboardingRoute/OnboardingRoute'

export const Route = createLazyFileRoute('/onboarding')({
  component: OnboardingRoute
})
