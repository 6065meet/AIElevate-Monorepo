import { useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { LoadingSpinner } from '@/service-design-system'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetUserProfileQuery } from '@/src/queries/useGetUserProfileQuery'

interface DestinationState {
  to: string
  search?: Record<string, string | boolean | undefined>
  replace?: boolean
}

/**
 * Handles post-auth callback routing by resolving errors,
 * fetching user profile, and redirecting to the next destination.
 */
export default function ReturnRoute() {
  const { userStore } = useStores()
  const { toast } = useToast()
  const [destination, setDestination] = useState<DestinationState | null>(null)
  const navigate = useNavigate()
  const { t, tUnsafe } = useTypedI18n()
  const errorParam = new URLSearchParams(window.location.search).get('error')
  const debugLog = useDebugLog()
  // Use isPending (status === 'pending') instead of isLoading (isPending && isFetching) so that
  // we also block navigation when React Query has paused the fetch due to a brief offline event.
  // On Windows, Chrome/Edge can fire a transient offline event during post-OAuth redirects, which
  // puts the query into { status: 'pending', fetchStatus: 'paused' } — isLoading is false in that
  // state, causing the effect to fall through and prematurely redirect to /login before the profile
  // fetch completes. isPending stays true until actual data (or an error) is received.
  const {
    data: userProfileData,
    isPending,
    isFetching,
    error
  } = useGetUserProfileQuery(
    {},
    {
      // RootLayout no longer bootstraps profile on anonymous routes.
      // Force a fresh read here so we don't route using a cached anonymous profile.
      refetchOnMount: 'always'
    }
  )

  useEffect(() => {
    const disableAutoLogin = () => {
      if (userStore.isAutoLoginDisabled) return

      debugLog.warn('Disabling auto-login due to login return failure')
      userStore.setIsAutoLoginDisabled(true)
    }

    if (destination) {
      return // we should already be going somewhere
    }

    // handle middleware login error
    if (errorParam) {
      debugLog.log('Error parameter found:', errorParam)
      disableAutoLogin()
      setDestination({
        to: '/login',
        search: {
          error: errorParam
        }
      })
      return
    }

    // Query may have cached null/error data and still be fetching a fresh profile.
    // In that case, wait for the in-flight fetch before deciding to redirect.
    if (isPending || isFetching) return

    if (error) {
      debugLog.log('Error getting user profile:', error)
      disableAutoLogin()
      setDestination({
        to: '/login',
        search: {
          error: 'login_failed'
        }
      })
      return
    }

    if (userProfileData?.user) {
      debugLog.log('We have a user:', userProfileData.user)
      userStore.setUser(userProfileData.user)
      // Clear the auto-login disabled flag on successful login
      if (userStore.isAutoLoginDisabled) {
        debugLog.log('Clearing isAutoLoginDisabled flag after successful login')
        userStore.setIsAutoLoginDisabled(false)
      }
      const urlBeforeLogin = localStorage.getItem('urlBeforeLogin')
      debugLog.log('urlBeforeLogin', urlBeforeLogin)
      // get the path from the url, removing the current domain
      let navigateTo = '/'
      if (urlBeforeLogin) {
        const urlBeforeLoginObj = new URL(urlBeforeLogin, window.location.href)
        const urlBeforeLoginPath = urlBeforeLoginObj.pathname
        const isLoginPath = urlBeforeLoginPath.indexOf('/login') === 0
        const isLogoutPath = urlBeforeLoginPath.indexOf('/logout') === 0
        if (!isLoginPath && !isLogoutPath) {
          // if the path is not login or logout, navigate to that path
          debugLog.log('navigating to urlBeforeLogin', urlBeforeLoginPath)
          //add the query parameters if any
          navigateTo = urlBeforeLoginPath + urlBeforeLoginObj.search
        } else
          debugLog.log(
            'not navigating to the urlBeforeLogin because it is a login or logout path',
            urlBeforeLoginPath
          )
      }
      setDestination({
        to: navigateTo,
        replace: true
      })
      return
    }

    debugLog.warn(
      'User is not logged in, null or invalid user data',
      userProfileData
    )

    disableAutoLogin()
    toast({
      title: t('routes.login.errors.unknown.title'),
      description: t('routes.login.errors.unknown.message'),
      variant: 'destructive'
    })

    setDestination({
      to: '/login'
    })
  }, [userProfileData, isPending, isFetching, error, errorParam])

  useEffect(() => {
    if (!destination) return

    debugLog.log('navigating to destination', destination)
    navigate({
      to: destination.to,
      search: destination.search,
      replace: destination.replace
    })

    const timerId = window.setTimeout(() => {
      // Delay cleanup briefly so post-login navigation can settle before we clear the stored
      // pre-login URL and re-enable auto-login. This also avoids premature cleanup/reset during
      // React StrictMode's development-only double invocation of effects.
      if (localStorage.getItem('urlBeforeLogin'))
        localStorage.removeItem('urlBeforeLogin')
      // Allow auto-login again once authentication succeeds and we leave login flows.

      if (destination.to !== '/login') {
        userStore.setIsAutoLoginDisabled(false)
      }
    }, 1000)

    return () => {
      window.clearTimeout(timerId)
    }
  }, [destination])

  if (errorParam) {
    return (
      <div
        data-testid={TestSelectors.pages.ReturnRouteSelectors.errorRedirecting}
        role="status"
        className="relative"
        aria-busy="true"
        aria-label={tUnsafe(errorParam, t('common.errors.unknown'))}
      >
        <LoadingSpinner
          block="parent"
          testIdKey={TestSelectors.pages.ReturnRouteSelectors.errorRedirecting}
        />
      </div>
    )
  }
  if (error && !isFetching) {
    return (
      <div
        data-testid={TestSelectors.pages.ReturnRouteSelectors.errorRedirecting}
        role="status"
        className="relative"
        aria-busy="true"
        aria-label={t('common.errors.unknown')}
      >
        <LoadingSpinner
          block="parent"
          testIdKey={TestSelectors.pages.ReturnRouteSelectors.errorRedirecting}
        />
      </div>
    )
  }
  return (
    <div
      data-testid={TestSelectors.pages.ReturnRouteSelectors.redirecting}
      role="status"
      className="relative"
      aria-busy="true"
      aria-label={t('common.loading')}
    >
      <LoadingSpinner
        block="parent"
        testIdKey={TestSelectors.pages.ReturnRouteSelectors.redirecting}
      />
    </div>
  )
}
