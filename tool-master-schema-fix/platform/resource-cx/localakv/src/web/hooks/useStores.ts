import { useContext } from 'react'
import ContextStores from '@/web/contexts/ContextStores'

/**
 * Returns the root store from React context.
 */
export function useStores() {
  const rootStore = useContext(ContextStores)

  if (!rootStore) {
    throw new Error('Store context is not available')
  }

  return rootStore
}
