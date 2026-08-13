import { useMemo } from 'react'
import type { NewContractModifierEntity } from '@/src/entities/NewContractModifierEntity'

/**
 * Hook to determine if navigation should be blocked
 */
export function useNavigationBlocker(
  modifierEntity: NewContractModifierEntity | null
) {
  const shouldBlockNavigation = useMemo(() => {
    return () => {
      if (!modifierEntity) return false
      return modifierEntity.hasUnsavedChanges
    }
  }, [modifierEntity])

  const handleLeave = useMemo(() => {
    return () => {
      if (modifierEntity) {
        modifierEntity.handleLeave()
      }
    }
  }, [modifierEntity])

  return { shouldBlockNavigation, handleLeave }
}
