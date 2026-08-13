import { LDProvider } from 'launchdarkly-react-client-sdk'
import type React from 'react'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useEnvironment } from '@/src/hooks/useStores'
import { createLaunchDarklyContext } from './createLaunchDarklyContext'
import { LaunchDarklyWrapper } from './LaunchDarklyWrapper'

interface LaunchDarklyProviderProps extends React.PropsWithChildren {}

/**
 * LaunchDarkly provider wrapper that shows a loading animation
 * while feature flags are being initialized
 */
export function LaunchDarklyProvider(props: LaunchDarklyProviderProps) {
  const environment = useEnvironment()
  const { info } = useDebugLog()

  const context = createLaunchDarklyContext(environment.config)

  // Log context creation for debugging
  if (environment.config.DEBUG) {
    if (context) {
      info('LaunchDarkly context created:', context)
    } else {
      info('LaunchDarkly context not created - using default anonymous context')
    }
  }

  return (
    <LDProvider
      clientSideID={environment.config.LAUNCHDARKLY_CLIENT_SIDE_ID}
      timeout={environment.config.LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS}
      context={context}
    >
      <LaunchDarklyWrapper
        timeout={environment.config.LAUNCHDARKLY_CLIENT_SIDE_TIMEOUT_SECONDS}
      >
        {props.children}
      </LaunchDarklyWrapper>
    </LDProvider>
  )
}
