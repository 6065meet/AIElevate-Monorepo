import { action } from 'mobx'
import type { AuthStore } from '@/src-onboarding/stores/AuthStore'
import type { DatastoreStore } from '@/src-onboarding/stores/DatastoreStore'

/**
 * Resume bootstrap polling on page load so a reloaded page doesn't get stuck
 * on a stale in_progress / not_started status.
 */
export const handleDatastoreInitializationPageLoad = (
  datastoreStore: DatastoreStore
) => action(() => datastoreStore.ensureBootstrapTracking())

/**
 * Stop datastore bootstrap polling on page unload to prevent unnecessary network requests and potential memory leaks.
 */
export const handleDatastoreInitializationPageUnload = (
  datastoreStore: DatastoreStore
) => action(() => datastoreStore.stopBootstrapPolling())

/**
 * Retry initialization after a bootstrap error.
 * Uses the appropriate endpoint depending on whether the platform is SaaS-managed.
 */
export const handleRetryInitializationClick = (
  datastoreStore: DatastoreStore
) => action(() => datastoreStore.startBootstrap())

/**
 * Navigate back to ElasticSearch setup (self-managed platforms only).
 */
export const handleBackToEsSetupClick = (datastoreStore: DatastoreStore) =>
  action(() => datastoreStore.rootStore.navigate('/configure-elastic-search'))

/**
 * Leave onboarding after a successful bootstrap by logging out and returning to app root.
 */
export const handleCompleteOnboardingClick = (authStore: AuthStore) =>
  action(() => {
    authStore.logout().finally(() => {
      window.location.assign('/')
    })
  })
