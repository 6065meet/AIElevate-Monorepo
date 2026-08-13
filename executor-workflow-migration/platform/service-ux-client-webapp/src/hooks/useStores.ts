import { useContext } from 'react'
import ContextStores from '@/src/contexts/ContextStores'
import type { Environment } from '@/src/environment/createEnvironment'
import type { Stores } from '@/src/stores/types'

/**
 * Retrieve stores from a React context.
 */
export function useStores(): Stores {
  const stores = useContext(ContextStores)

  if (!stores) {
    throw new Error('Stores are not available in ContextStores context')
  }

  return stores.stores
}

/**
 * Return store environment.
 */
export function useEnvironment(): Environment {
  const { rootStore } = useStores()

  return rootStore.environment
}
