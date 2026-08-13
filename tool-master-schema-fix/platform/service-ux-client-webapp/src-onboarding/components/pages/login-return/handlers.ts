import { action } from 'mobx'
import type { AuthStore } from '@/src-onboarding/stores/AuthStore'
import type { ProductSetupStore } from '@/src-onboarding/stores/ProductSetupStore'

/**
 * Validate the returning onboarding session.
 */
export const handleLoginReturnPageLoad = (
  authStore: AuthStore,
  productSetupStore: ProductSetupStore
) =>
  action(() => {
    authStore.fetchUserProfile().then(() => {
      authStore.isAuthenticated
        ? authStore.rootStore.navigate(productSetupStore.getNextStepAfterAuth())
        : authStore.rootStore.navigate('/login')
    })
  })
