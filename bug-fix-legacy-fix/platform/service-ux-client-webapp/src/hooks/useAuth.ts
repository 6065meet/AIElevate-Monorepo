import { useStores } from '@/src/hooks/useStores'
import { Endpoint, getApiUrl } from '../types/endpoints'

export function useAuth() {
  const { userStore } = useStores()

  const logout = async () => {
    userStore.logout()
  }

  const login = async () => {
    const loginUrl = getApiUrl(Endpoint.MICROSOFT_LOGIN_URL)
    localStorage.setItem('urlBeforeLogin', window.location.href)
    console.log('urlBeforeLogin', window.location.href)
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
