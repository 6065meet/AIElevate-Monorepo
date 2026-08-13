import { DotLottieReact } from '@lottiefiles/dotlottie-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, useDarkMode } from '@/service-design-system'
import ContactSupportLink from '@/src/components/ui/ContactSupportLink'
import { ANIMATION_TIMEOUTS } from '@/src/config/constants'
import { useCriticalAssetPreloader } from '@/src/hooks/useCriticalAssetPreloader'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import ThemeHeadTemplate from '@/src/theme/default/ThemeHeadTemplate'

interface ErrorPageTemplateProps {
  title: string
  subtitle: string
  buttonText: string
  buttonBehavior?: 'reload' | 'back' | (() => void)
  testId?: string
  animationUrl?: string
  customAnimation?: React.ReactNode
  fallbackAnimation?: React.ReactNode
  documentTitle?: string
}

// Default image when Lottie fails to load
export const FallbackAnimationTemplate = () => (
  <div style={{ width: '100%', height: '100%', lineHeight: 0 }}>
    <img alt="Error illustration" src="/images/errors/dog.png" />
  </div>
)

const ErrorPageTemplate = observer(
  ({
    title,
    subtitle,
    buttonText,
    buttonBehavior = 'back',
    testId = 'error-page',
    animationUrl,
    customAnimation,
    documentTitle = `Revenue Recovery - ${title}`
  }: ErrorPageTemplateProps) => {
    const { t } = useTypedI18n()
    const { getPreloadState, isAssetLoaded } = useCriticalAssetPreloader()
    const [animationError, setAnimationError] = useState(false)
    const [showFallback, setShowFallback] = useState(false)
    const debugLog = useDebugLog()

    const lottieState = animationUrl ? getPreloadState(animationUrl) : null
    const dark = useDarkMode()

    // Set up a fallback timeout in case the animation doesn't load within a reasonable time
    useEffect(() => {
      if (!animationUrl) return

      const timer = setTimeout(() => {
        if (!isAssetLoaded(animationUrl) || lottieState?.error) {
          debugLog.warn(
            'Lottie animation timed out or failed to preload, showing fallback'
          )
          setShowFallback(true)
        }
      }, ANIMATION_TIMEOUTS.LOTTIE_FALLBACK_TIMEOUT)

      return () => clearTimeout(timer)
    }, [isAssetLoaded, lottieState?.error, debugLog.warn, animationUrl])

    const shouldShowFallback =
      animationError || lottieState?.error || showFallback

    const handleButtonClick = () => {
      if (typeof buttonBehavior === 'function') {
        buttonBehavior()
      } else if (buttonBehavior === 'reload') {
        window.location.reload()
      } else {
        // Default 'back' behavior
        if (
          document.referrer &&
          new URL(document.referrer).origin === window.location.origin
        ) {
          window.location.href = document.referrer
        } else {
          window.location.href = '/'
        }
      }
    }

    return createPortal(
      <div
        data-testid={testId}
        className="fixed top-0 left-0 z-[9999] w-screen h-screen bg-white dark:bg-[#2E2E2E]"
      >
        <ThemeHeadTemplate
          documentTitle={documentTitle}
          lightOrDark={dark ? 'dark' : 'light'}
        />
        <div className="md:grid md:grid-cols-2 md:gap-4 md:items-center md:justify-center max-w-[52.6875rem] mx-auto h-full ">
          <div className="p-[2.5rem] flex flex-col gap-[2.5rem] ">
            <h1 className="text-[2rem] leading-[130%] tracking-[-0.036rem]">
              {title}
            </h1>
            <p className="text-[1.1rem] leading-[150%]">{subtitle}</p>
            <p className="flex gap-6">
              <ContactSupportLink />
              <Button onClick={handleButtonClick}>{buttonText}</Button>
            </p>
          </div>
          <div>
            {customAnimation ? (
              customAnimation
            ) : shouldShowFallback ? (
              <FallbackAnimationTemplate />
            ) : (
              animationUrl && (
                <DotLottieReact
                  src={animationUrl}
                  loop
                  autoplay
                  onError={() => setAnimationError(true)}
                />
              )
            )}
          </div>
        </div>
      </div>,
      document.body
    )
  }
)

export default ErrorPageTemplate
