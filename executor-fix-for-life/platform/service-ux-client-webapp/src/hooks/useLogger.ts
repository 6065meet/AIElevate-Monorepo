import { useStores } from './useStores'

/**
 * Shorthand to access the logger from the root store.
 */
export function useLogger() {
  const { rootStore } = useStores()
  return rootStore.logger
}
