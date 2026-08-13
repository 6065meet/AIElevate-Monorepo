/*
  Displays an error page with a fallback animation and error details (for admin only).
  Allows users to navigate back to the dashboard or contact support.
*/

import { DotLottieReact } from '@lottiefiles/dotlottie-react'
import { useRouterState } from '@tanstack/react-router'
import axios from 'axios'
import { AlertTriangleIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  ExternalLink,
  Link
} from '@/service-design-system'
import ContactSupportLink from '@/src/components/ui/ContactSupportLink'
import { LOTTIE_ASSETS } from '@/src/config/assets'
import { ANIMATION_TIMEOUTS } from '@/src/config/constants'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { createConfiguration } from '@/src/environment/config'
import { useCriticalAssetPreloader } from '@/src/hooks/useCriticalAssetPreloader'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import ConnectionLostError from './ConnectionLostError'

interface ErrorPageProps {
  error?: Error
  resetErrorBoundary?: () => void
}

// Fallback SVG animation for when Lottie fails to load
const FallbackAnimation = () => (
  <div className="w-full h-64 flex items-center justify-center">
    <div className="relative">
      <div className="w-32 h-32 border-8 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-3xl font-bold text-gray-400">Error</span>
      </div>
    </div>
  </div>
)
export const isConnectionLostError = (error: unknown): boolean => {
  return axios.isAxiosError(error) && error.response?.status === 503
}
export const ErrorPage = observer(function ErrorPage({
  error,
  resetErrorBoundary
}: ErrorPageProps) {
  // Add a class to the body to allow CSS to hide elements in error state

  useEffect(() => {
    document.body.classList.add('error-page-active')
    return () => {
      document.body.classList.remove('error-page-active')
    }
  }, [])

  const supportLink = createConfiguration().SUPPORT_URL
  const LOTTIE_URL = LOTTIE_ASSETS.ERROR_PAGE
  const { t } = useTypedI18n()
  const router = useRouterState()
  const user = useStores().userStore?.user
  const [animationError, setAnimationError] = useState(false)
  const { getPreloadState, isAssetLoaded } = useCriticalAssetPreloader()
  const lottieState = getPreloadState(LOTTIE_URL)
  const [showFallback, setShowFallback] = useState(false)
  const debugLog = useDebugLog()
  const [initialPathname] = useState(router.location.pathname)
  const isOnDashboard = initialPathname.startsWith(ROUTES.DASHBOARD)

  // if resetErrorBoundary is provided, listen for route changes on the router and call resetErrorBoundary if the route changes
  useEffect(() => {
    if (!resetErrorBoundary) return
    if (initialPathname === router.location.pathname) return // Only reset if the pathname has changed
    debugLog.info('Resetting error boundary due to route change')
    setTimeout(() => {
      resetErrorBoundary()
    }, 300)
  }, [router.location.pathname, initialPathname])

  // Set up a fallback timeout in case the animation doesn't load within a reasonable time
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isAssetLoaded(LOTTIE_URL) || lottieState.error) {
        debugLog.warn(
          'Lottie animation timed out or failed to preload, showing fallback'
        )
        setShowFallback(true)
      }
    }, ANIMATION_TIMEOUTS.LOTTIE_FALLBACK_TIMEOUT)

    return () => clearTimeout(timer)
  }, [isAssetLoaded, lottieState.error, debugLog.warn])
  const isAdmin = user?.roles?.some(role => role === USER_ROLES.ADMIN) || false
  //only admins can view error details
  const canViewErrorDetails = isAdmin
  const dashboardRoute = { to: ROUTES.DASHBOARD }

  const goToDashboard = () => {
    window.location.href = dashboardRoute.to
  }
  const shouldShowFallback = animationError || lottieState.error || showFallback
  const gotoDashboardButton = resetErrorBoundary ? (
    <Link
      variant="outline"
      href={dashboardRoute.to}
      testIdKey="go-to-dashboard-link"
    >
      {t('common.errorPage.goToDashboard')}
    </Link>
  ) : (
    <Button variant="outline" onClick={goToDashboard}>
      {t('common.errorPage.goToDashboard')}
    </Button>
  )

  // Handle 503 Service Unavailable errors
  if (isConnectionLostError(error)) {
    console.error(
      'Service unavailable - connection lost',
      axios.isAxiosError(error) ? error.response?.data : error
    )
    return <ConnectionLostError />
  }
  return (
    <div className="flex flex-col items-center justify-center w-full h-full screen:overflow-auto pb-4">
      <div
        test-id="error-box"
        className="w-[30rem] min-h-0 screen:overflow-auto p-6 border border-[#D3D3D3] rounded-lg shadow-md bg-white dark:bg-[#3A3A3A] dark:border-[#505050]"
      >
        <div className="relative screen:overflow-auto overflow-x-hidden flex flex-col gap-6">
          <div className="flex flex-col justify-center items-center gap-4 min-w-[15.926rem]">
            {shouldShowFallback ? (
              <FallbackAnimation />
            ) : (
              <DotLottieReact
                src={LOTTIE_URL}
                loop
                autoplay
                onError={() => setAnimationError(true)}
              />
            )}
          </div>
          <div
            role="alert"
            className="flex min-h-[4rem] p-4 items-start gap-2 self-stretch rounded-lg bg-[#F8D4D4] border border-[#DC2626] text-sm text-[#252525] font-normal leading-[150%]"
          >
            <div>
              <AlertTriangleIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-bold">{t('common.errorPage.title')}</h1>
              <p>{t('common.errorPage.subtitle')}</p>
              <p>
                <ContactSupportLink />
              </p>
            </div>
          </div>
          {canViewErrorDetails && error?.message && (
            <div className="z-10">
              <Accordion
                type="single"
                collapsible
                testIdKey="error-details-accordion"
              >
                <AccordionItem
                  value="item-1"
                  className="bg-transparent dark:bg-transparent border-0"
                  testIdKey="error-details-item"
                >
                  <AccordionTrigger
                    className="text-[#505050] dark:text-[#F5F5F5] text-sm font-medium leading-[150%] hover:no-underline p-0"
                    testIdKey="error-details-trigger"
                  >
                    {t('common.errorPage.viewErrorDetails')}
                  </AccordionTrigger>
                  <AccordionContent
                    className="text-black bg-[#F5F5F5] dark:text-[#F5F5F5] dark:bg-[#505050] p-4 mt-2 text-sm leading-[150%] font-medium"
                    testIdKey="error-details-content"
                  >
                    {error.message}
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          )}
          <div className="flex justify-center">
            {isOnDashboard ? (
              <ExternalLink
                variant="outline"
                href={supportLink}
                testIdKey="contact-support"
              >
                {t('common.labels.contactSupport')}
              </ExternalLink>
            ) : (
              gotoDashboardButton
            )}
          </div>
        </div>
      </div>
    </div>
  )
})
