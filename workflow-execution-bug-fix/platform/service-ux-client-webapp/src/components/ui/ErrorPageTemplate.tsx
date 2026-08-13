import { Button, useDarkMode } from '@ailevate/design-system'
import { DotLottieReact } from '@lottiefiles/dotlottie-react'

import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ANIMATION_TIMEOUTS } from '@/src/config/constants'
import { useCriticalAssetPreloader } from '@/src/hooks/useCriticalAssetPreloader'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import ThemeHeadTemplate from '@/src/theme/default/ThemeHeadTemplate'

interface ErrorPageTemplateProps {
  title: string
  subtitle: string
  buttonText: string
  onButtonClick?: () => void
  testId?: string
  animationUrl: string
  fallbackAnimation?: React.ReactNode
  fallbackAnimationText?: string
  documentTitle?: string
}

// Default fallback SVG animation for when Lottie fails to load
export const FallbackAnimationTemplate = ({
  text = '404'
}: {
  text?: string
}) => (
  <div className="w-full h-64 flex items-center justify-center">
    <div className="relative">
      <div className="w-32 h-32 border-8 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-3xl font-bold text-gray-400">{text}</span>
      </div>
    </div>
  </div>
)

const ErrorPageTemplate = observer(
  ({
    title,
    subtitle,
    buttonText,
    onButtonClick,
    testId = 'error-page',
    animationUrl,
    fallbackAnimation,
    fallbackAnimationText = 'Error',
    documentTitle = `Revenue Recovery - ${title}`
  }: ErrorPageTemplateProps) => {
    const { getPreloadState, isAssetLoaded } = useCriticalAssetPreloader()
    const [animationError, setAnimationError] = useState(false)
    const [showFallback, setShowFallback] = useState(false)
    const debugLog = useDebugLog()

    const lottieState = getPreloadState(animationUrl)
    const dark = useDarkMode()

    // Set up a fallback timeout in case the animation doesn't load within a reasonable time
    useEffect(() => {
      const timer = setTimeout(() => {
        if (!isAssetLoaded(animationUrl) || lottieState.error) {
          debugLog.warn(
            'Lottie animation timed out or failed to preload, showing fallback'
          )
          setShowFallback(true)
        }
      }, ANIMATION_TIMEOUTS.LOTTIE_FALLBACK_TIMEOUT)

      return () => clearTimeout(timer)
    }, [isAssetLoaded, lottieState.error, debugLog.warn, animationUrl])

    const shouldShowFallback =
      animationError || lottieState.error || showFallback

    const handleButtonClick = () => {
      if (onButtonClick) {
        onButtonClick()
      } else {
        if (
          document.referrer &&
          new URL(document.referrer).origin === window.location.origin
        ) {
          window.history.back()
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
        <div className="md:grid md:grid-cols-2 md:gap-4 md:items-center md:justify-center max-w-[52.6875rem] mx-auto h-full">
          <div className="p-[2.5rem] flex flex-col gap-[2.5rem]">
            <h1 className="text-[3rem] leading-[130%] tracking-[-0.036rem]">
              {title}
            </h1>
            <p className="text-[1.125rem] leading-[150%]">{subtitle}</p>
            <p>
              <Button onClick={handleButtonClick}>{buttonText}</Button>
            </p>
          </div>
          <div>
            {shouldShowFallback ? (
              (fallbackAnimation ?? (
                <FallbackAnimationTemplate text={fallbackAnimationText} />
              ))
            ) : (
              <DotLottieReact
                src={animationUrl}
                loop
                autoplay
                onError={() => setAnimationError(true)}
              />
            )}
          </div>
        </div>
      </div>,
      document.body
    )
  }
)

export default ErrorPageTemplate
