import { observer } from 'mobx-react-lite'
import type { PropsWithChildren } from 'react'
import { Navigate } from 'react-router-dom'
import { useStores } from '@/src-onboarding/hooks/useStores'
import { getRoute } from '@/src-onboarding/routes/router'

/**
 * Redirects to /login if the user is not authenticated.
 */
export const AuthGuard = observer(({ children }: PropsWithChildren) => {
  const { authStore } = useStores()

  if (!authStore.isAuthenticated) {
    return <Navigate to={getRoute('/login')} replace />
  }

  return <>{children}</>
})
