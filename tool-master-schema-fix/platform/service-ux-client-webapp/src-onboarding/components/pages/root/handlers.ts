import { action } from 'mobx'
import type { RootStore } from '@/src-onboarding/stores/RootStore'

/**
 * Onboarding entry point. Validates the onboarding session and routes to the appropriate next step.
 */
export const handleInitialLoad = (rootStore: RootStore) =>
  action(async () => {
    const { authStore, productSetupStore } = rootStore.stores

    Promise.all([
      authStore.fetchUserProfile(),
      productSetupStore.fetchProductSetupAdminEmail(),
      productSetupStore.fetchIsSaasManaged()
    ]).then(() => {
      // If not authenticated or if no email saved in AKV, redirect to the main login page
      if (!authStore.isAuthenticated || !productSetupStore.adminEmail) {
        authStore.logout().then(() => {
          rootStore.navigate('/login', { replace: true })
        })
      }
    })
  })
