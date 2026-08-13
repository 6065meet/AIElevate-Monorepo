import { useEffect } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { useGetSecuritySettingsQuery } from '../queries/useGetSecuritySettingsQuery'

/**
 * Hook that integrates React Query with SecuritySettingsStore
 * This hook fetches security settings data and populates the MobX store
 */
export const useSecuritySettingsLoader = () => {
  const { securitySettingsStore } = useStores()

  const queryResult = useGetSecuritySettingsQuery({})

  // Populate the MobX store when data is loaded
  useEffect(() => {
    if (queryResult.data && !securitySettingsStore.isInitialized) {
      try {
        securitySettingsStore.populateFromResponse(queryResult.data)
        securitySettingsStore.markAsInitialized()
      } catch (error) {
        console.error('Failed to populate security settings store:', error)
      }
    }
  }, [queryResult.data])

  return {
    ...queryResult,
    store: securitySettingsStore
  }
}
