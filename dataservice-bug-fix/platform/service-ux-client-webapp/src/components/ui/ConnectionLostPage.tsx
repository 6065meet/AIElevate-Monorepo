import { DotLottieReact } from '@lottiefiles/dotlottie-react'
import { AlertTriangleIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { Alert, Card, CardContent } from '@/service-design-system'
import { LOTTIE_ASSETS } from '@/src/config/assets'
import { ANIMATION_TIMEOUTS } from '@/src/config/constants'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { useCriticalAssetPreloader } from '@/src/hooks/useCriticalAssetPreloader'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import ContactSupportLink from './ContactSupportLink'

// Fallback animation for when Lottie fails to load
const FallbackAnimation = () => (
  <div className="w-full h-64 flex items-center justify-center">
    <div className="relative">
      <div className="w-32 h-32 border-8 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-3xl font-bold text-gray-400">503</span>
      </div>
    </div>
  </div>
)

export default observer(function ConnectionLostPage() {
  const { t } = useTypedI18n()
  const { userStore } = useStores()
  const { getPreloadState, isAssetLoaded } = useCriticalAssetPreloader()
  const [animationError, setAnimationError] = useState(false)
  const [showFallback, setShowFallback] = useState(false)
  const debugLog = useDebugLog()

  const LOTTIE_URL = LOTTIE_ASSETS.ERROR_PAGE
  const lottieState = getPreloadState(LOTTIE_URL)

  // Determine if user is admin for role-based messaging
  const isAdmin =
    userStore.user?.roles?.some(role => role === USER_ROLES.ADMIN) || false

  // Use appropriate translation key based on user role
  const translationKey = isAdmin
    ? 'routes.login.errors.connection_lost_admin'
    : 'routes.login.errors.connection_lost'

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
  }, [isAssetLoaded, lottieState.error, debugLog.warn, LOTTIE_URL])

  const shouldShowFallback = animationError || lottieState.error || showFallback

  return (
    <div className="flex items-center justify-center h-full p-6">
      <Card className="max-w-md w-full">
        <CardContent className="p-8 flex flex-col items-center">
          {/* Traffic Cone Animation */}
          <div className="mb-6">
            {shouldShowFallback ? (
              <FallbackAnimation />
            ) : (
              <DotLottieReact
                src={LOTTIE_URL}
                loop
                autoplay
                onError={() => setAnimationError(true)}
                className="w-48 h-48"
              />
            )}
          </div>

          {/* Alert Component */}
          <div className="w-full">
            <Alert
              variant="error"
              icon={<AlertTriangleIcon className="w-5 h-5" />}
              header={t(`${translationKey}.title`)}
            >
              <div className="space-y-3">
                <p>{t(`${translationKey}.message`)}</p>
                {isAdmin && <ContactSupportLink />}
              </div>
            </Alert>
          </div>
        </CardContent>
      </Card>
    </div>
  )
})
