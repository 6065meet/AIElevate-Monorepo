import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { LoadingAnimation } from '@/service-design-system'
import { ROUTES } from '@/src/config/routeConstants.ts'
import { useStores } from '@/src/hooks/useStores'
import type { OnboardingStepProps } from '@/src/types/OnboardingStepRef'
import EhrConnectionRouteNew from '../EhrConnectionRoute/EhrConnectionRoute'
import EhrConnectionRouteLegacy from '../EhrConnectionRouteLegacy/EhrConnectionRouteLegacy'

/**
 * Wrapper component that routes to either the new or legacy EHR Connection route
 * based on the feature flag and search parameter state.
 *
 * Logic:
 * 1. If FF (release-ux-ai-11210-enable-clinical-notes) is disabled/missing -> legacy
 * 2. If FF is enabled -> new by default, but can override with ?legacy=true
 * 3. Legacy state is sticky in MobX session but resets on page reload
 */
export default observer(function EhrConnectionRouteWrapper(
  props: OnboardingStepProps
) {
  const { ehrLegacyModeStore, rbacStore } = useStores()
  const urlState = useSearch({
    from: ROUTES.EHR_CONNECTION
  })

  // Get the feature flag and search param
  const featureFlagEnabled = rbacStore.isFeatureFlagEnabled(
    'release-ux-ai-11210-enable-clinical-notes'
  )
  const legacySearchParam = urlState.legacy

  // Initialize the legacy mode store on mount or when the inputs change
  useEffect(() => {
    ehrLegacyModeStore.initializeLegacyMode(
      featureFlagEnabled,
      legacySearchParam
    )
  }, [featureFlagEnabled, legacySearchParam, ehrLegacyModeStore])

  // Show loading until the store is initialized
  if (!ehrLegacyModeStore.isInitialized) {
    return (
      <div
        data-component-name="EhrConnectionRouteWrapper-Loading"
        data-file-path={ehrLegacyModeStore.ui.debugFilePath(import.meta.url)}
      >
        <LoadingAnimation block="parent" />
      </div>
    )
  }

  // Route to the appropriate component
  if (ehrLegacyModeStore.isLegacyMode) {
    return <EhrConnectionRouteLegacy {...props} />
  }

  return <EhrConnectionRouteNew {...props} />
})
