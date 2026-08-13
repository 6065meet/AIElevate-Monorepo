import { useMemo } from 'react'

/**
 * Hook to determine if navigation should be blocked
 */
export function useNavigationBlocker(hasUnsavedChanges: boolean) {
  const shouldBlockNavigation = useMemo(() => {
    return () => hasUnsavedChanges
  }, [hasUnsavedChanges])

  return { shouldBlockNavigation }
}
