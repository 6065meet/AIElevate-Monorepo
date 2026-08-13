import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { showInitialLoader } from '@/src/libs/helpers/initialLoader'
import { Endpoint, getApiUrl } from '../types/endpoints'

async function waitForPaint(): Promise<void> {
  await new Promise<void>(resolve => {
    requestAnimationFrame(() => resolve())
  })
}

/**
 * Selects the authentication endpoint for a login method.
 */
export function getAuthenticationLoginEndpoint(
  methodId: LoginDomain.AuthenticationMethodId
): Endpoint {
  switch (methodId) {
    case 'microsoft':
      return Endpoint.MICROSOFT_LOGIN_URL
    case 'saml':
      return Endpoint.SAML_LOGIN_URL
    case 'email':
    case 'google':
      throw new Error(`Unsupported authentication login method: ${methodId}`)
  }
}

export function useAuth() {
  const { userStore } = useStores()
  const debugLog = useDebugLog()

  async function logout() {
    userStore.logout()
  }

  async function login(methodId: LoginDomain.AuthenticationMethodId) {
    const loginUrl = getApiUrl(getAuthenticationLoginEndpoint(methodId))

    localStorage.setItem('urlBeforeLogin', window.location.href)

    showInitialLoader()
    await waitForPaint()

    debugLog.log('urlBeforeLogin', window.location.href)
    window.location.href = loginUrl
  }

  return {
    login,
    logout,
    user: userStore.user,
    userIsLoading: userStore.isLoading,
    isAuthenticated: userStore.isAuthenticated
  }
}
