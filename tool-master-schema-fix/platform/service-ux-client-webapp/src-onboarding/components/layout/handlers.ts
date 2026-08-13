import { action } from 'mobx'
import type { AuthStore } from '@/src-onboarding/stores/AuthStore'

/**
 * Handle logout by clearing the user profile and redirecting to the main app.
 */
export const handleLogoutOnClick = (authStore: AuthStore) =>
  action(() => {
    authStore.logout().then(() => {
      window.location.assign('/')
    })
  })
