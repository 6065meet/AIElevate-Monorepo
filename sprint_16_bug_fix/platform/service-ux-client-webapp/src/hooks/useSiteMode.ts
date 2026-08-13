import { SiteMode } from '../enums/SiteMode'
import { useAuth } from './useAuth'
import { useStores } from './useStores'

/**
 * Hook to determine and manage the current site mode.
 * Returns 'onboarding' if user is authenticated but onboarding is not complete,
 * otherwise returns 'normal'.
 */
export function useSiteMode() {
  const { onboardingStore } = useStores()
  const { user } = useAuth()

  // If user is not authenticated, always return normal mode
  // (authentication flows handle this case separately)
  if (!user) {
    return SiteMode.NORMAL
  }

  // If onboarding data hasn't been loaded yet, assume normal mode
  // to avoid flashing between states
  if (!onboardingStore.onboardingSteps) {
    return SiteMode.NORMAL
  }

  // If in reconnection mode, return reconnection mode
  if (onboardingStore.isReconnectionMode) {
    return SiteMode.RECONNECTION
  }

  // If onboarding is not completed, return onboarding mode
  if (!onboardingStore.isFullyCompleted) {
    return SiteMode.ONBOARDING
  }

  // Default to normal mode
  return SiteMode.NORMAL
}
