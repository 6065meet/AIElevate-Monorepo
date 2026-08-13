import { useContext } from 'react'
import { USER_ROLES } from '@/src/constants/UserRoles'
import ContextStores from '@/src/contexts/ContextStores'

/**
 * Returns whether the current user has the admin role.
 * Used e.g. to gate technical error details to admins.
 *
 * Reads the store context directly (instead of useStores, which throws)
 * so components rendered without a store provider — unit tests, isolated
 * fragments — safely resolve to non-admin rather than crashing.
 */
export function useIsAdmin(): boolean {
  const rootStore = useContext(ContextStores)

  return (
    rootStore?.stores?.userStore?.user?.roles?.some(
      role => role === USER_ROLES.ADMIN
    ) || false
  )
}
