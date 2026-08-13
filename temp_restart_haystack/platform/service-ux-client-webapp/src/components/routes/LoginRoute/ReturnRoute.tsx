import { useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { LoadingAnimation } from '@/service-design-system'
import { ROUTES } from '@/src/config/routeConstants'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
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
  const { data: userProfileData, isPending, error } = useGetUserProfileQuery({})

  useEffect(() => {
    if (destination) {
      return // we should already be going somewhere
    }

    // handle middleware login error
    if (errorParam) {
      debugLog.log('Error parameter found:', errorParam)
      setDestination({
        to: ROUTES.LOGIN,
        search: {
          error: errorParam
        }
      })
      return
    }

    if (error) {
      debugLog.log('Error getting user profile:', error)
      setDestination({
        to: ROUTES.LOGIN,
        search: {
          error: 'login_failed'
        }
      })
      return
    }
    if (isPending) return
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
        const isLoginPath = urlBeforeLoginPath.indexOf(ROUTES.LOGIN) === 0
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
    setDestination({
      to: ROUTES.LOGIN
    })
  }, [userProfileData, isPending, error])
  useEffect(() => {
    if (destination) {
      debugLog.log('navigating to destination', destination)
      navigate({
        to: destination.to,
        search: destination.search,
        replace: destination.replace
      })
      setTimeout(() => {
        //since we're not actually using a mobx store for this setting, with React strict mode everything fires twice so we just need to remove the urlBeforeLogin after 1 second
        if (localStorage.getItem('urlBeforeLogin'))
          localStorage.removeItem('urlBeforeLogin')
        //allow user auto login again if user had manually logged out

        if (destination.to !== ROUTES.LOGIN) {
          // if we are not navigating to the login page, we can remove the disableAutoLogin flag
          if (localStorage.getItem('disableAutoLogin'))
            localStorage.removeItem('disableAutoLogin')
        }
      }, 1000)
    }
  }, [destination])
  if (errorParam) {
    return (
      // biome-ignore lint/a11y/useSemanticElements: changing it to an output causes visual bugs
      <div
        data-testid={TestSelectors.pages.ReturnRouteSelectors.errorRedirecting}
        role="status"
        className="relative"
        aria-busy="true"
        aria-label={tUnsafe(errorParam)}
      >
        <LoadingAnimation
          block="parent"
          testIdKey={TestSelectors.pages.ReturnRouteSelectors.errorRedirecting}
        />
      </div>
    )
  }
  if (error) {
    return (
      // biome-ignore lint/a11y/useSemanticElements: changing it to an output causes visual bugs
      <div
        data-testid={TestSelectors.pages.ReturnRouteSelectors.errorRedirecting}
        role="status"
        className="relative"
        aria-busy="true"
        aria-label={tUnsafe(error.message)}
      >
        <LoadingAnimation
          block="parent"
          testIdKey={TestSelectors.pages.ReturnRouteSelectors.errorRedirecting}
        />
      </div>
    )
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: changing it to an output causes visual bugs
    <div
      data-testid={TestSelectors.pages.ReturnRouteSelectors.redirecting}
      role="status"
      className="relative"
      aria-busy="true"
      aria-label={t('common.loading')}
    >
      <LoadingAnimation
        block="parent"
        testIdKey={TestSelectors.pages.ReturnRouteSelectors.redirecting}
      />
    </div>
  )
}
