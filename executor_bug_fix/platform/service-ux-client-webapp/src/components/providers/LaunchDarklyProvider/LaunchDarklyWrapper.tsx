import { useFlags } from 'launchdarkly-react-client-sdk'
import { useEffect, useState } from 'react'
import { LaunchDarklySelectors } from '@/library-common-resources/testing/selectors/webapp'
import { LoadingAnimation } from '@/service-design-system'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface LaunchDarklyWrapperProps extends React.PropsWithChildren {
  timeout: number
}

/**
 * Inner component that checks if LaunchDarkly is ready
 * This component runs inside the LDProvider context
 * We use a timeout-based approach to ensure the app loads even if LD fails
 */
export function LaunchDarklyWrapper(props: LaunchDarklyWrapperProps) {
  const [isReady, setIsReady] = useState(false)
  const flags = useFlags()
  const { info, warn } = useDebugLog()
  const { t } = useTypedI18n()
  const { userStore } = useStores()

  useEffect(() => {
    // Check if we already have flags on mount
    if (isReady) return
    if (Object.keys(flags).length > 0) {
      info('LaunchDarkly flags are already available, proceeding with app')
      setIsReady(true)
      // Update UserStore with the latest feature flags
      userStore.updateFeatureFlags(flags)
      return
    }

    // Set up a timer that will fire regardless
    const timeoutMs = props.timeout * 1000 // Convert seconds to milliseconds
    const timer = setTimeout(() => {
      setIsReady(true)
      warn(
        'LaunchDarkly initialization timeout reached, proceeding with default flags'
      )
    }, timeoutMs)

    return () => clearTimeout(timer)
  }, [isReady])

  // Separate effect to handle flags changing
  useEffect(() => {
    if (isReady) return
    if (Object.keys(flags).length > 0) {
      info('LaunchDarkly flags updated, proceeding with app')
      setIsReady(true)

      // Update UserStore with the latest feature flags
      userStore.updateFeatureFlags(flags)
    }
  }, [isReady, flags, info, userStore])

  // Show loading animation while LaunchDarkly is initializing
  if (!isReady) {
    return (
      // biome-ignore lint/a11y/useSemanticElements: changing it to an output causes visual bugs
      <div
        data-testid={LaunchDarklySelectors.loadingFlags}
        aria-label={t('common.loading')}
        className="fixed inset-0 z-50 flex items-center justify-center bg-white dark:bg-[#2E2E2E]"
        role="status"
        aria-live="polite"
      >
        <LoadingAnimation block="screen" />
      </div>
    )
  }

  // Render the app once LaunchDarkly is ready or timeout is reached
  return <>{props.children}</>
}
