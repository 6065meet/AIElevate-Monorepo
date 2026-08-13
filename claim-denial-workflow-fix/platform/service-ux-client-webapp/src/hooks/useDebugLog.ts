import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Returns the debug logger from the environment.
 */
export function useDebugLog() {
  const environment = useEnvironment()
  return environment.logger
}
