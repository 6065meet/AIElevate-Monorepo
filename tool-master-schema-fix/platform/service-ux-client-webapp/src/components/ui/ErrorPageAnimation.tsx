import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { ANIMATION_TIMEOUTS } from '@/src/config/constants'
import { useCriticalAssetPreloader } from '@/src/hooks/useCriticalAssetPreloader'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { LazyDotLottieReact } from './LazyDotLottieReact'

interface ErrorPageAnimationProps {
  animationUrl?: string
  customAnimation?: React.ReactNode
  fallbackAnimation?: React.ReactNode
}

// Default image when Lottie fails to load
export const FallbackAnimationTemplate = () => (
  <div style={{ width: '100%', height: '100%', lineHeight: 0 }}>
    <img alt="Error illustration" src="/images/errors/dog.png" />
  </div>
)

/**
 * Illustration slot content for the design-system ErrorPageTemplate: renders a
 * Lottie animation with preload/timeout fallback handling, or a custom
 * animation when supplied.
 */
export const ErrorPageAnimation = observer(
  ({
    animationUrl,
    customAnimation,
    fallbackAnimation
  }: ErrorPageAnimationProps) => {
    const { getPreloadState, isAssetLoaded } = useCriticalAssetPreloader()
    const [animationError, setAnimationError] = useState(false)
    const [showFallback, setShowFallback] = useState(false)
    const debugLog = useDebugLog()

    const lottieState = animationUrl ? getPreloadState(animationUrl) : null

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

    if (customAnimation) {
      return <>{customAnimation}</>
    }

    if (shouldShowFallback) {
      return <>{fallbackAnimation ?? <FallbackAnimationTemplate />}</>
    }

    if (!animationUrl) {
      return null
    }

    return (
      <LazyDotLottieReact
        src={animationUrl}
        loop
        autoplay
        onError={() => setAnimationError(true)}
      />
    )
  }
)
