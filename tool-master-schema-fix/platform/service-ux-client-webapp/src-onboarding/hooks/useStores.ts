import { useContext } from 'react'
import type { Environment } from '@/src-onboarding/environment/createEnvironment'
import StoresContext from '@/src-onboarding/libs/contexts/StoresContext'
import type { Stores } from '@/src-onboarding/stores/RootStore'

/**
 * Returns onboarding stores from React context.
 */
export function useStores(): Stores {
  const rootStore = useContext(StoresContext)

  if (!rootStore) {
    throw new Error('Onboarding stores are not available in context')
  }

  return rootStore.stores
}

/**
 * Returns onboarding environment from React context.
 */
export function useEnvironment(): Environment {
  const { rootStore } = useStores()
  return rootStore.environment
}
